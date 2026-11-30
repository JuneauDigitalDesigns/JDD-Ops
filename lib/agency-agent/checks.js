/**
 * lib/agency-agent/checks.js — correctness guards for JDD's own receptionist, the sibling of
 * lib/onboard-checks.js's checkPromptParity / checkLiveAgentSetup.
 *
 * Two callers, one implementation (the pattern the root suite uses throughout):
 *   - test/agency-agent.test.mjs runs them against the committed prompt + fixture agent payloads;
 *   - scripts/provision-agency-agent.mjs runs checkAgencyPromptParity before any upload, and
 *     checkAgencyLiveAgentSetup in --verify against the live Retell agent.
 *
 * Each returns { ok, problems } — never throws — so a caller can decide whether to refuse.
 */

import {
  smsConsentAsk,
  aiStatementSentence,
  SMS_CONSENT_FIELD,
  RECORDING_RETENTION_DAYS,
} from '../voice-consent.js';
import {
  AGENCY_BUSINESS_NAME,
  AGENCY_PROMPT_SECTIONS,
  AGENCY_POST_CALL_WEBHOOK_URL,
  agencyBeginMessage,
  buildAgencyAnalysisData,
} from './index.js';

/** The analysis field names a lead needs, so the webhook mapping never reads a field the agent won't fill. */
export const AGENCY_ANALYSIS_FIELDS = buildAgencyAnalysisData().map((f) => f.name);

/** Normalise a `##` header the way checkPromptParity does: strip markdown + smart quotes, uppercase. */
function headerKey(raw) {
  return String(raw)
    .replace(/[*_`]/g, '')
    .replace(/[‘’]/g, "'")
    .trim()
    .toUpperCase();
}

/**
 * Hold the committed prompt to what is fixed about it (two correct prompts are never byte-equal, but
 * these invariants must hold): the JDD sections in order, the approved consent ask and AI-statement
 * line verbatim, the call-back number variables with their fallback, no square brackets, and the
 * phonetic-alphabet ban. onboard.js's equivalent refuses a client prompt that fails its own version.
 */
export function checkAgencyPromptParity(prompt) {
  const problems = [];
  const text = String(prompt ?? '');

  const headers = [...text.matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => headerKey(m[1]));
  const want = AGENCY_PROMPT_SECTIONS.map((s) => s.toUpperCase());
  if (headers.join('\n') !== want.join('\n')) {
    problems.push(`sections must be exactly, in order: ${want.join(' | ')} — found: ${headers.join(' | ') || '(none)'}`);
  }

  if (/[[\]]/.test(text)) problems.push('prompt contains square brackets (no bracketed placeholders or stage directions)');

  if (!text.includes(smsConsentAsk(AGENCY_BUSINESS_NAME))) {
    problems.push('missing the approved SMS consent ask, word for word');
  }
  if (!text.includes(aiStatementSentence(AGENCY_BUSINESS_NAME))) {
    problems.push('missing the approved AI-statement line, word for word');
  }

  if (!text.includes('{{callback_number_spoken}}')) problems.push('missing {{callback_number_spoken}}');
  if (!text.includes('{{user_number}}')) problems.push('missing the {{user_number}} fallback');

  if (!/phonetic|military/i.test(text)) problems.push('must rule out the phonetic/military alphabet by name');

  return { ok: problems.length === 0, problems };
}

/**
 * Read-only guard over the LIVE agent + the LLM it is actually bound to (pass both, already fetched
 * from Retell, plus the master template id to refuse a bind to it). Mirrors checkLiveAgentSetup:
 * own LLM (not master), recorded-line begin_message, AI-statement + full prompt parity, voicemail
 * hang-up, signed URLs, 365-day retention, the analysis fields the webhook reads, and the webhook_url.
 */
export function checkAgencyLiveAgentSetup({ agent, llm, templateLlmId } = {}) {
  const problems = [];
  if (!agent) return { ok: false, problems: ['no agent to check'] };

  const engine = agent.response_engine || {};
  if (engine.type !== 'retell-llm' || !engine.llm_id) {
    problems.push('agent is not bound to a retell-llm response engine');
  } else if (templateLlmId && engine.llm_id === templateLlmId) {
    problems.push('agent is bound to the MASTER template LLM, not its own');
  }

  if (!llm) {
    problems.push('could not read the bound LLM');
  } else {
    if (llm.begin_message !== agencyBeginMessage()) {
      problems.push('begin_message is not the recorded-line disclosure');
    }
    const par = checkAgencyPromptParity(llm.general_prompt);
    if (!par.ok) problems.push(`prompt fails parity: ${par.problems.join('; ')}`);
  }

  const vm = agent.voicemail_option && agent.voicemail_option.action;
  if (!vm || vm.type !== 'hangup') problems.push('voicemail is not set to hang up');

  if (agent.opt_in_signed_url !== true) problems.push('signed recording URLs are not enabled');
  if (agent.data_storage_retention_days !== RECORDING_RETENTION_DAYS) {
    problems.push(`data retention is not ${RECORDING_RETENTION_DAYS} days (found ${agent.data_storage_retention_days})`);
  }

  const have = new Set((agent.post_call_analysis_data || []).map((f) => f.name));
  for (const name of AGENCY_ANALYSIS_FIELDS) {
    if (!have.has(name)) problems.push(`analysis field missing from the live agent: ${name}`);
  }
  if (!have.has(SMS_CONSENT_FIELD)) problems.push(`analysis field missing: ${SMS_CONSENT_FIELD}`);

  if (agent.webhook_url !== AGENCY_POST_CALL_WEBHOOK_URL) {
    problems.push(`webhook_url is not ${AGENCY_POST_CALL_WEBHOOK_URL} (found ${agent.webhook_url || '(unset)'})`);
  }

  return { ok: problems.length === 0, problems };
}
