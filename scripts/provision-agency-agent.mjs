/**
 * scripts/provision-agency-agent.mjs — create (or preview, or verify) Juneau Digital Designs' OWN
 * Retell receptionist, the agency business line. The sibling of onboard.js's createRetellAgent, but
 * for JDD itself rather than a client, so it does not touch clients/, .env.local, Make or Airtable.
 *
 *   node scripts/provision-agency-agent.mjs            # preview: print the exact LLM + agent bodies
 *   node scripts/provision-agency-agent.mjs --preview  # (same)
 *   node scripts/provision-agency-agent.mjs --write     # create the LLM + agent in Retell
 *   node scripts/provision-agency-agent.mjs --verify    # read the live agent and check it
 *       [--agent-id agent_xxx]                          # verify a specific agent (else env / provisioned.json)
 *
 * Secrets (RETELL_API_KEY, the master RETELL_LLM_ID) are read from the root .env and NEVER printed.
 * The LLM + agent ids this creates are not secrets; they are printed and written to
 * lib/agency-agent/provisioned.json (gitignored) so --verify can find them and so you can paste the
 * agent id into the agency env (RETELL_AGENT_ID).
 */

import dotenv from 'dotenv';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  AGENCY_BUSINESS_NAME,
  AGENCY_POST_CALL_WEBHOOK_URL,
  agencyBeginMessage,
  agencyLlmCreateBody,
  agencyAgentCreateBody,
  loadAgencyPrompt,
  buildAgencyAnalysisData,
} from '../lib/agency-agent/index.js';
import { checkAgencyPromptParity, checkAgencyLiveAgentSetup } from '../lib/agency-agent/checks.js';

dotenv.config({ override: true });

const HERE = dirname(fileURLToPath(import.meta.url));
const PROVISIONED_PATH = join(HERE, '..', 'lib', 'agency-agent', 'provisioned.json');
const RETELL = 'https://api.retellai.com';

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const valueOf = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};

const MODE = has('--write') ? 'write' : has('--verify') ? 'verify' : 'preview';

function die(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}
function requireEnv(name) {
  const v = process.env[name];
  if (!v) die(`${name} is not set in the root .env — needed for --${MODE}.`);
  return v;
}
function authHeaders(apiKey) {
  return { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
}
function readProvisioned() {
  try {
    return existsSync(PROVISIONED_PATH) ? JSON.parse(readFileSync(PROVISIONED_PATH, 'utf8')) : {};
  } catch {
    return {};
  }
}

async function main() {
  // The approved prompt is the source of truth; refuse before any upload if it drifted.
  const prompt = loadAgencyPrompt();
  const parity = checkAgencyPromptParity(prompt);
  if (!parity.ok) {
    console.error('✖ The committed agent prompt fails parity — refusing to continue:');
    for (const p of parity.problems) console.error(`   - ${p}`);
    process.exit(1);
  }
  console.log('✓ agent-prompt.txt passes parity.');

  if (MODE === 'verify') return verify();

  // Build the create bodies. In preview we fetch the master LLM for its real model + tools when we
  // can; without creds we fall back so the shape is still shown.
  let tpl = {};
  let apiKey = process.env.RETELL_API_KEY || null;
  const templateLlmId = process.env.RETELL_LLM_ID || null;
  const voiceId = process.env.RETELL_DEFAULT_VOICE_ID || '(RETELL_DEFAULT_VOICE_ID)';

  if (MODE === 'write') {
    apiKey = requireEnv('RETELL_API_KEY');
    requireEnv('RETELL_LLM_ID');
    requireEnv('RETELL_DEFAULT_VOICE_ID');
  }

  if (apiKey && templateLlmId) {
    const res = await fetch(`${RETELL}/get-retell-llm/${templateLlmId}`, { headers: authHeaders(apiKey) });
    if (res.ok) tpl = await res.json();
    else if (MODE === 'write') die(`get-retell-llm (master ${templateLlmId}) returned ${res.status}: ${await res.text()}`);
    else console.log(`  (could not read the master LLM: ${res.status} — showing the fallback model/tools)`);
  } else if (MODE === 'preview') {
    console.log('  (no RETELL_API_KEY/RETELL_LLM_ID in env — showing the fallback model/tools)');
  }

  const llmBody = agencyLlmCreateBody({ tpl, agentPrompt: prompt });
  const agentBody = agencyAgentCreateBody({ llmId: '<new-llm-id>', voiceId });

  if (MODE === 'preview') return preview(llmBody, agentBody, { templateLlmId });

  return write({ apiKey, templateLlmId, voiceId, prompt });
}

function preview(llmBody, agentBody, { templateLlmId }) {
  const fields = buildAgencyAnalysisData().map((f) => f.name);
  console.log('\n──────────────────────────────────────────────────────────────');
  console.log(`PREVIEW — would create JDD's own receptionist "${AGENCY_BUSINESS_NAME}"`);
  console.log('──────────────────────────────────────────────────────────────');
  console.log(`\nMaster LLM to clone model+tools from: ${templateLlmId || '(RETELL_LLM_ID not set)'}`);
  console.log(`begin_message (spoken first, verbatim):\n  "${agencyBeginMessage()}"`);
  console.log(`\nwould POST ${RETELL}/create-retell-llm:`);
  console.log(indent(JSON.stringify({ ...llmBody, general_prompt: `<${llmBody.general_prompt.length} chars — the approved prompt>` }, null, 2)));
  console.log(`\nwould POST ${RETELL}/create-agent (bound to the new LLM):`);
  console.log(indent(JSON.stringify(agentBody, null, 2)));
  console.log(`\nanalysis fields: ${fields.join(', ')}`);
  console.log(`post-call webhook: ${AGENCY_POST_CALL_WEBHOOK_URL}`);
  console.log('\nNothing was created. Re-run with --write to create it.\n');
}

async function write({ apiKey, templateLlmId, voiceId, prompt }) {
  const headers = authHeaders(apiKey);

  // Clone the master's model + tools (never bind to the master itself).
  const tplRes = await fetch(`${RETELL}/get-retell-llm/${templateLlmId}`, { headers });
  if (!tplRes.ok) die(`get-retell-llm (master ${templateLlmId}) returned ${tplRes.status}: ${await tplRes.text()}`);
  const tpl = await tplRes.json();

  const llmRes = await fetch(`${RETELL}/create-retell-llm`, {
    method: 'POST',
    headers,
    body: JSON.stringify(agencyLlmCreateBody({ tpl, agentPrompt: prompt })),
  });
  if (!llmRes.ok) die(`create-retell-llm returned ${llmRes.status}: ${await llmRes.text()}`);
  const llmId = (await llmRes.json()).llm_id;
  if (!llmId) die('create-retell-llm response had no llm_id');
  if (llmId === templateLlmId) die('refusing to bind the agency agent to the MASTER Retell LLM');
  console.log(`  ✓ LLM: ${llmId}`);

  const agentRes = await fetch(`${RETELL}/create-agent`, {
    method: 'POST',
    headers,
    body: JSON.stringify(agencyAgentCreateBody({ llmId, voiceId })),
  });
  if (!agentRes.ok) die(`create-agent returned ${agentRes.status}: ${await agentRes.text()}`);
  const agentId = (await agentRes.json()).agent_id;
  if (!agentId) die('create-agent response had no agent_id');
  console.log(`  ✓ Agent: ${agentId}`);

  const record = { businessName: AGENCY_BUSINESS_NAME, llm_id: llmId, agent_id: agentId, createdAt: new Date().toISOString() };
  writeFileSync(PROVISIONED_PATH, JSON.stringify(record, null, 2) + '\n');
  console.log('\n──────────────────────────────────────────────────────────────');
  console.log('Created. Paste this into the AGENCY env (not committed):');
  console.log(`  RETELL_AGENT_ID=${agentId}`);
  console.log('──────────────────────────────────────────────────────────────');
  console.log(`Recorded to ${PROVISIONED_PATH} (gitignored). Verify with:  node scripts/provision-agency-agent.mjs --verify\n`);
}

async function verify() {
  const apiKey = requireEnv('RETELL_API_KEY');
  const headers = authHeaders(apiKey);
  const templateLlmId = process.env.RETELL_LLM_ID || null;
  const agentId = valueOf('--agent-id') || process.env.RETELL_AGENT_ID || readProvisioned().agent_id;
  if (!agentId) die('no agent to verify — pass --agent-id, set RETELL_AGENT_ID, or run --write first.');

  const aRes = await fetch(`${RETELL}/get-agent/${agentId}`, { headers });
  if (!aRes.ok) die(`get-agent ${agentId} returned ${aRes.status}: ${await aRes.text()}`);
  const agent = await aRes.json();

  let llm = null;
  const boundLlmId = agent.response_engine && agent.response_engine.llm_id;
  if (boundLlmId) {
    const lRes = await fetch(`${RETELL}/get-retell-llm/${boundLlmId}`, { headers });
    if (lRes.ok) llm = await lRes.json();
  }

  const result = checkAgencyLiveAgentSetup({ agent, llm, templateLlmId });
  if (result.ok) {
    console.log(`\n✓ Live agent ${agentId} ("${agent.agent_name}") is set up correctly.\n`);
  } else {
    console.error(`\n✖ Live agent ${agentId} has problems:`);
    for (const p of result.problems) console.error(`   - ${p}`);
    console.error('');
    process.exit(1);
  }
}

function indent(s) {
  return s.split('\n').map((l) => '  ' + l).join('\n');
}

main().catch((e) => die(e && e.stack ? e.stack : String(e)));
