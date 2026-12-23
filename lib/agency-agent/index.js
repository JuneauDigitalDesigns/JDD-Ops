/**
 * lib/agency-agent/ — Juneau Digital Designs' OWN inbound receptionist (the agency business line).
 *
 * This is the sibling of the client voice stack in onboard.js + lib/voice-consent.js, but for JDD
 * itself. A caller dials JDD's new business number; the agency site's /api/voice rings the owner's
 * cell (CLIENT_FORWARD_PHONE) first and, on no-answer, hands the call to THIS agent, which qualifies
 * the caller as a prospect for JDD, answers from the agency FAQ, and drops a lead onto the console
 * /leads board through the agency's /api/lead/business-call webhook.
 *
 * JDD is a one-off, not a clients/{slug} entry, so it does NOT go through onboard.js. The prompt is
 * the exact text Xander approved, stored verbatim in agent-prompt.txt (not generated), so what gets
 * uploaded is what he signed off. The fixed voice/consent building blocks are reused from
 * lib/voice-consent.js so the recording disclosure, the SMS-consent ask and the privacy settings
 * stay identical to a client agent's.
 *
 * scripts/provision-agency-agent.mjs creates the LLM + agent from here; checks.js holds the parity
 * and live-agent guards; test/agency-agent.test.mjs pins them.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  VOICEMAIL_OPTION,
  SIGNED_RECORDING_SETTINGS,
  RECORDING_RETENTION_SETTINGS,
  WEBHOOK_EVENT_SETTINGS,
  SMS_CONSENT_FIELD,
  SMS_CONSENT_CHOICES,
} from '../voice-consent.js';

const HERE = dirname(fileURLToPath(import.meta.url));

/** The business name, spoken and written everywhere this agent identifies itself. */
export const AGENCY_BUSINESS_NAME = 'Juneau Digital Designs';

/** Matches onboard.js MAX_CALL_DURATION_MS (a client agent's ceiling). */
export const AGENCY_MAX_CALL_DURATION_MS = 600_000;

/**
 * Where Retell posts call_analyzed for this agent. The agency route resolves the call to a lead and
 * enqueues it. `www`, not the apex, because the apex 307s and a redirect can drop the body/headers.
 */
export const AGENCY_POST_CALL_WEBHOOK_URL = 'https://www.juneaudigitaldesigns.com/api/lead/business-call';

/** The committed, approved prompt. */
export const AGENCY_PROMPT_PATH = join(HERE, 'agent-prompt.txt');

/**
 * The recorded-line disclosure, spoken verbatim before the caller can say anything (the LLM's
 * begin_message, start_speaker 'agent'). JDD's own wording — a period rather than the client line's
 * em dash — approved with the prompt. The AI-statement line follows in the agent's first own turn
 * (it is in the GREETING section of the prompt), per Xander's choice that the line say it is an AI.
 */
export function agencyBeginMessage() {
  return `This call is recorded. Hi, this is ${AGENCY_BUSINESS_NAME}. How can I help you today?`;
}

/**
 * The generated prompt's sections, in order. JDD's own list — the client PROMPT_SECTIONS pin
 * client-only sections (NO SCHEDULING, SERVICES, WHY CHOOSE, PRICING-never-quote) that don't apply
 * to a sales line that must gate-qualify, explain the process, and talk price. checkAgencyPromptParity
 * holds the committed prompt to exactly this.
 */
export const AGENCY_PROMPT_SECTIONS = [
  'ROLE',
  'CORE SPEAKING RULES',
  'GREETING',
  "IF ASKED WHETHER YOU'RE A REAL PERSON OR AN AI",
  'WHAT THE CALLER WANTS',
  'QUALIFICATION',
  'HOW IT WORKS',
  'CONTACT COLLECTION',
  'PLANS AND PRICING',
  'ANSWERING QUESTIONS',
  'FAQ',
  'WHY JUNEAU DIGITAL DESIGNS',
  'CLOSING',
  'EDGE CASES',
  'NEVER',
];

/** Read the approved prompt from disk. */
export function loadAgencyPrompt() {
  return readFileSync(AGENCY_PROMPT_PATH, 'utf8');
}

/**
 * Structured fields Retell extracts after each call into call_analysis.custom_analysis_data. The
 * agency /api/lead/business-call webhook maps these onto a QueuedLead:
 *   caller_name → name, business_name → businessName, callback_number → phone (fallback from_number),
 *   caller_email → email, plan_interest → planInterest, qualifying_notes (+ qualified, consent) → notes.
 *
 * qualifying_notes is deliberately allowed to be empty: when a caller self-qualifies ("I need a
 * website") the agent does not run the deeper questions, so there is nothing to record there — and
 * that is fine, the lead still lands with name/plan. The deeper answers only appear when they were asked.
 */
export function buildAgencyAnalysisData() {
  return [
    {
      type: 'string',
      name: 'caller_name',
      description: "The caller's full name as they gave it. Empty string if never provided — never guess.",
    },
    {
      type: 'string',
      name: 'business_name',
      description: "The caller's own business name as they gave it. Empty string if never provided — never guess.",
    },
    {
      type: 'string',
      name: 'callback_number',
      description:
        "The best number the caller asked to be reached at, as spoken during the call (digits only). Empty string if none was spoken — never guess, and never use Juneau Digital Designs' own number.",
    },
    {
      type: 'string',
      name: 'caller_email',
      description: "The caller's email address exactly as they gave it, in normal email form. Empty string if never provided — never guess.",
    },
    {
      type: 'enum',
      name: 'plan_interest',
      choices: ['website', 'receptionist', 'both', 'unsure'],
      description:
        'What the caller said they want: "website" for a website only, "receptionist" for the AI receptionist only, "both" for both together, "unsure" if they never settled on one.',
    },
    {
      type: 'enum',
      name: 'qualified',
      choices: ['yes', 'no', 'unsure'],
      description:
        '"yes" if what the caller described shows Juneau Digital Designs can help them — for example no website, missing calls they struggle to return, nowhere to track customers or jobs, or several services with no pages for them. "no" if they are clearly not a fit. "unsure" if it could not be determined.',
    },
    {
      type: 'string',
      name: 'qualifying_notes',
      description:
        "The caller's answers to the qualifying questions, in a few plain sentences: whether they have a website and what it lacks, whether they miss calls and find it hard to call people back, and whether they can keep track of their customers and jobs. Empty string if the deeper qualifying questions were not asked — for example the caller already knew what they wanted.",
    },
    {
      type: 'enum',
      name: SMS_CONSENT_FIELD,
      choices: [...SMS_CONSENT_CHOICES],
      description:
        `The caller's answer when asked near the end of the call whether ${AGENCY_BUSINESS_NAME} may text them about this request. ` +
        '"granted" ONLY if they clearly said yes to that specific question. "declined" if they said no. ' +
        '"unknown" if the question was never asked, the call ended before they answered, or the answer stayed unclear or conditional. ' +
        'Never infer consent from anything else said during the call.',
    },
  ];
}

/**
 * Body of create-retell-llm for JDD's own LLM. Mirrors onboard.js clientLlmCreateBody: clone the
 * master template's model + tools, carry the approved prompt, and set the recorded-line disclosure
 * as the fixed opening line.
 */
export function agencyLlmCreateBody({ tpl = {}, agentPrompt }) {
  return {
    model: tpl.model ?? 'gpt-4.1-mini',
    ...(tpl.model_high_priority !== undefined ? { model_high_priority: tpl.model_high_priority } : {}),
    ...(tpl.tool_call_strict_mode !== undefined ? { tool_call_strict_mode: tpl.tool_call_strict_mode } : {}),
    ...(Array.isArray(tpl.general_tools) ? { general_tools: tpl.general_tools } : {}),
    general_prompt: agentPrompt,
    start_speaker: 'agent',
    begin_message: agencyBeginMessage(),
  };
}

/**
 * Body of create-agent for JDD. Mirrors onboard.js clientAgentCreateBody, plus webhook_url pointing
 * at the agency's own post-call route (a client agent's webhook_url points at its Make clone instead).
 */
export function agencyAgentCreateBody({ llmId, voiceId, webhookUrl = AGENCY_POST_CALL_WEBHOOK_URL }) {
  return {
    agent_name: AGENCY_BUSINESS_NAME,
    response_engine: { type: 'retell-llm', llm_id: llmId },
    voice_id: voiceId,
    max_call_duration_ms: AGENCY_MAX_CALL_DURATION_MS,
    post_call_analysis_data: buildAgencyAnalysisData(),
    voicemail_option: VOICEMAIL_OPTION,
    ...SIGNED_RECORDING_SETTINGS,
    ...RECORDING_RETENTION_SETTINGS,
    webhook_url: webhookUrl,
    ...WEBHOOK_EVENT_SETTINGS,
  };
}
