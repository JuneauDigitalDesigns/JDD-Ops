/**
 * Juneau Digital Designs' own receptionist (lib/agency-agent/): the committed prompt, the analysis
 * schema the lead webhook reads, the Retell create bodies, and the live-agent guard.
 *
 * Invariants, not decoration — break the fix and watch each go red:
 *   - the approved prompt must keep the JDD sections in order, the verbatim consent ask + AI line,
 *     the call-back number variables, and no square brackets (checkAgencyPromptParity);
 *   - the agent body must carry voicemail hang-up, signed URLs, 365-day retention, the webhook, and
 *     every analysis field the lead mapping reads (checkAgencyLiveAgentSetup);
 *   - the recorded-line disclosure is fixed text, never generated.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AGENCY_BUSINESS_NAME,
  AGENCY_PROMPT_SECTIONS,
  AGENCY_POST_CALL_WEBHOOK_URL,
  agencyBeginMessage,
  agencyLlmCreateBody,
  agencyAgentCreateBody,
  loadAgencyPrompt,
  buildAgencyAnalysisData,
} from '../lib/agency-agent/index.js';
import { checkAgencyPromptParity, checkAgencyLiveAgentSetup } from '../lib/agency-agent/checks.js';
import { smsConsentAsk, aiStatementSentence } from '../lib/voice-consent.js';

const PROMPT = loadAgencyPrompt();

test('the committed prompt passes parity', () => {
  const r = checkAgencyPromptParity(PROMPT);
  assert.deepEqual(r.problems, []);
  assert.equal(r.ok, true);
});

test('the prompt carries the approved consent ask and AI-statement line verbatim', () => {
  assert.ok(PROMPT.includes(smsConsentAsk(AGENCY_BUSINESS_NAME)), 'consent ask verbatim');
  assert.ok(PROMPT.includes(aiStatementSentence(AGENCY_BUSINESS_NAME)), 'AI-statement line verbatim');
});

test('the prompt has the JDD sections, in order, and no square brackets', () => {
  const headers = [...PROMPT.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1].trim().toUpperCase());
  assert.deepEqual(headers, AGENCY_PROMPT_SECTIONS.map((s) => s.toUpperCase()));
  assert.ok(!/[[\]]/.test(PROMPT), 'no square brackets anywhere');
});

test('parity catches the ways the prompt could break', () => {
  assert.equal(checkAgencyPromptParity(PROMPT.replace('## QUALIFICATION', '## QUALIFYING')).ok, false, 'renamed section');
  assert.equal(checkAgencyPromptParity(PROMPT + '\nAsk [their name].').ok, false, 'square brackets');
  assert.equal(checkAgencyPromptParity(PROMPT.replace(smsConsentAsk(AGENCY_BUSINESS_NAME), 'Can we text you?')).ok, false, 'reworded consent');
  assert.equal(checkAgencyPromptParity(PROMPT.replace(aiStatementSentence(AGENCY_BUSINESS_NAME), "I'm a bot.")).ok, false, 'reworded AI line');
  assert.equal(checkAgencyPromptParity(PROMPT.replace('{{callback_number_spoken}}', 'the number')).ok, false, 'dropped number variable');
});

test('begin_message is the recorded-line disclosure (fixed text, names the business, says recorded)', () => {
  const bm = agencyBeginMessage();
  assert.match(bm, /recorded/i);
  assert.ok(bm.includes(AGENCY_BUSINESS_NAME));
});

test('the analysis schema has the fields the lead webhook maps', () => {
  const fields = buildAgencyAnalysisData();
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]));
  for (const n of ['caller_name', 'business_name', 'callback_number', 'caller_email', 'plan_interest', 'qualified', 'qualifying_notes', 'sms_consent']) {
    assert.ok(byName[n], `missing analysis field ${n}`);
  }
  assert.deepEqual(byName.plan_interest.choices, ['website', 'receptionist', 'both', 'unsure']);
  assert.deepEqual(byName.qualified.choices, ['yes', 'no', 'unsure']);
  assert.equal(byName.qualifying_notes.type, 'string');
  assert.deepEqual(byName.sms_consent.choices, ['granted', 'declined', 'unknown']);
});

test('the LLM body carries the prompt, the fixed opening line, and agent-first start', () => {
  const body = agencyLlmCreateBody({ tpl: { model: 'gpt-4.1-mini' }, agentPrompt: PROMPT });
  assert.equal(body.general_prompt, PROMPT);
  assert.equal(body.begin_message, agencyBeginMessage());
  assert.equal(body.start_speaker, 'agent');
  assert.equal(body.model, 'gpt-4.1-mini');
});

test('the agent body carries the privacy settings, webhook and analysis schema', () => {
  const body = agencyAgentCreateBody({ llmId: 'llm_x', voiceId: 'voice_x' });
  assert.equal(body.response_engine.type, 'retell-llm');
  assert.equal(body.response_engine.llm_id, 'llm_x');
  assert.equal(body.voicemail_option.action.type, 'hangup');
  assert.equal(body.opt_in_signed_url, true);
  assert.equal(body.data_storage_retention_days, 365);
  assert.equal(body.webhook_url, AGENCY_POST_CALL_WEBHOOK_URL);
  assert.equal(body.post_call_analysis_data.length, buildAgencyAnalysisData().length);
});

// ── live-agent guard ────────────────────────────────────────────────────────
const goodAgent = () => ({
  agent_name: AGENCY_BUSINESS_NAME,
  response_engine: { type: 'retell-llm', llm_id: 'llm_jdd' },
  voicemail_option: { action: { type: 'hangup' } },
  opt_in_signed_url: true,
  data_storage_retention_days: 365,
  post_call_analysis_data: buildAgencyAnalysisData(),
  webhook_url: AGENCY_POST_CALL_WEBHOOK_URL,
});
const goodLlm = () => ({ llm_id: 'llm_jdd', begin_message: agencyBeginMessage(), general_prompt: PROMPT });

test('checkAgencyLiveAgentSetup passes a correct live agent', () => {
  const r = checkAgencyLiveAgentSetup({ agent: goodAgent(), llm: goodLlm(), templateLlmId: 'llm_master' });
  assert.deepEqual(r.problems, []);
  assert.equal(r.ok, true);
});

test('checkAgencyLiveAgentSetup refuses a master binding', () => {
  const agent = goodAgent();
  agent.response_engine.llm_id = 'llm_master';
  const r = checkAgencyLiveAgentSetup({ agent, llm: { ...goodLlm(), llm_id: 'llm_master' }, templateLlmId: 'llm_master' });
  assert.equal(r.ok, false);
  assert.ok(r.problems.some((p) => /master/i.test(p)));
});

test('checkAgencyLiveAgentSetup catches wrong retention, missing webhook, missing field, wrong begin_message, non-hangup voicemail', () => {
  const retention = goodAgent();
  retention.data_storage_retention_days = 30;
  assert.equal(checkAgencyLiveAgentSetup({ agent: retention, llm: goodLlm(), templateLlmId: 'm' }).ok, false);

  const webhook = goodAgent();
  webhook.webhook_url = 'https://example.com/other';
  assert.equal(checkAgencyLiveAgentSetup({ agent: webhook, llm: goodLlm(), templateLlmId: 'm' }).ok, false);

  const field = goodAgent();
  field.post_call_analysis_data = field.post_call_analysis_data.filter((f) => f.name !== 'qualifying_notes');
  assert.equal(checkAgencyLiveAgentSetup({ agent: field, llm: goodLlm(), templateLlmId: 'm' }).ok, false);

  const bm = { ...goodLlm(), begin_message: 'Hello.' };
  assert.equal(checkAgencyLiveAgentSetup({ agent: goodAgent(), llm: bm, templateLlmId: 'm' }).ok, false);

  const vm = goodAgent();
  vm.voicemail_option = { action: { type: 'continue' } };
  assert.equal(checkAgencyLiveAgentSetup({ agent: vm, llm: goodLlm(), templateLlmId: 'm' }).ok, false);
});
