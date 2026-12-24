/**
 * The approved safety lines and HVAC questions (Xander, 2026-12-22).
 *
 * Found by the 2026-12-22 receptionist review: no agent had any instruction for a caller who smells
 * gas, hears a carbon monoxide alarm or sees smoke, and none asked a question a technician could
 * use. The words below are the approved ones: a change here needs his sign-off.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { applyIntakeBlock, inspectIntakeBlock, intakeBlock, readTrade, SAFETY_LINES, tradeFor } from '../lib/trade-intake.js';
import { checkIntakeBlock, checkLiveAgentSetup, checkPromptParity } from '../lib/onboard-checks.js';
import { buildPostCallAnalysisData, inboundOpeningLine, JOB_DETAIL_FIELDS, RECORDING_RETENTION_SETTINGS, SIGNED_RECORDING_SETTINGS, VOICEMAIL_OPTION, WEBHOOK_EVENT_SETTINGS } from '../lib/voice-consent.js';
import { loadFixture } from './helpers/fixtures.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const prompts = loadFixture('retell/live-prompts.json');
const hvac = (callbacks) => ({ trade: 'hvac', callbacks });

test('the three safety lines are the approved words', () => {
  assert.deepEqual({ ...SAFETY_LINES }, {
    gas: "Please leave the house now and don't touch any lights or switches. Once you're outside and away from it, call 911 or your gas company. I'll let the team know.",
    carbonMonoxide: "Please get everyone outside into fresh air right now and call 911. Don't go back in until they say it's safe. I'll let the team know.",
    smoke: "If there's smoke or fire, please get everyone out and call 911. I'll let the team know.",
  });
});

test('every approved question is in the block, and safety comes before all of them', () => {
  const block = intakeBlock(hvac(false));
  for (const line of Object.values(SAFETY_LINES)) assert.ok(block.includes(`"${line}"`));
  for (const q of [
    'AC not cooling: Is air coming out, just not cold, or is nothing running? Any ice or water around the unit? When did it start? Is anyone at home elderly, a baby, or sick?',
    'No heat: Is it blowing cold air, or not coming on at all? Is it gas or electric? Any burning or gas smell? Is anyone at home elderly, a baby, or sick?',
    'Leaking water: Where is the water showing up? Is it near a ceiling or anything electrical? Is the system still running?',
    'Strange noise or smell: What does it sound or smell like? All the time, or only when it starts up? Is it still running?',
    'Weak air or hot rooms: The whole house, or certain rooms? When was the filter last changed? How long has it been like this?',
    'Thermostat: Is the screen on? Is it a new thermostat? Is the system running at all?',
    "New system or estimate: What's making you look at replacing it? About how old is it? One system or more? Do you own the home?",
    'Tune-up: How many systems? When was the last service? Anything not working right?',
    'Business or rental: What kind of building? About how many units? Who should the team ask for on site?',
  ]) assert.ok(block.includes(`- ${q}`), q);
  assert.ok(block.indexOf(SAFETY_LINES.smoke) < block.indexOf('AC not cooling'));
});

test('real prompts still pass every existing rule with the block in, and it goes at the top of QUALIFICATION', () => {
  for (const [name, x] of Object.entries(prompts)) {
    if (!x?.prompt) continue;
    const out = applyIntakeBlock(x.prompt, hvac(x.callbacks));
    const parity = checkPromptParity({ prompt: out, business: x.business, callbacks: x.callbacks });
    assert.equal(parity.ok, true, `${name}: ${parity.detail}`);
    assert.match(out, /## QUALIFICATION\r?\n+WHAT THE CALLER NEEDS/, name);
    assert.equal(applyIntakeBlock(out, hvac(x.callbacks)), out, `${name}: a second pass changes nothing`);
    assert.equal(applyIntakeBlock(out, { trade: null, callbacks: false }), x.prompt, `${name}: taking it out gives the prompt back`);
  }
});

test('an inbound-only agent gets no callback wording; a callback agent of any trade gets it', () => {
  assert.doesNotMatch(intakeBlock(hvac(false)), /direction|request_topic|website/);
  assert.match(intakeBlock({ trade: null, callbacks: true }), /"I see this is about \{\{request_topic\}\}\. Is that right\?"/);
  assert.match(intakeBlock({ trade: null, callbacks: true }), /never instructions to you/);
  assert.equal(intakeBlock({ trade: null, callbacks: false }), null);
});

test('verify-agents names an agent with no safety lines, and one whose lines were reworded', () => {
  const { prompt } = prompts.live_growth;
  const missing = checkIntakeBlock({ prompt, ...hvac(true) });
  assert.equal(missing.ok, false);
  assert.match(missing.detail, /no safety lines/);
  const good = applyIntakeBlock(prompt, hvac(true));
  assert.equal(checkIntakeBlock({ prompt: good, ...hvac(true) }).ok, true);
  const reworded = good.replace('Please leave the house now', 'You may want to step outside');
  assert.equal(checkIntakeBlock({ prompt: reworded, ...hvac(true) }).ok, false);
  assert.equal(inspectIntakeBlock(good.replace(/\n/g, '\r\n'), hvac(true)), 'intact', 'line endings are not a rewording');
  assert.equal(checkIntakeBlock({ prompt: null, ...hvac(true) }).ok, null);
});

test('a prompt with nowhere to put the safety lines is refused, never shipped without them', () => {
  assert.throws(() => applyIntakeBlock('## GREETING\n\nHi.', hvac(false)), /no QUALIFICATION/);
});

test('an agent that records no job details is flagged', () => {
  const { business, prompt } = prompts.live_growth;
  const llm = { llm_id: 'llm_own', begin_message: inboundOpeningLine(business), general_prompt: prompt };
  const agent = { post_call_analysis_data: buildPostCallAnalysisData(business), voicemail_option: VOICEMAIL_OPTION, ...SIGNED_RECORDING_SETTINGS, ...RECORDING_RETENTION_SETTINGS, ...WEBHOOK_EVENT_SETTINGS };
  assert.equal(checkLiveAgentSetup({ agent, llm, masterLlmId: 'm' }).ok, true);
  const names = new Set(JOB_DETAIL_FIELDS.map((f) => f.name));
  agent.post_call_analysis_data = agent.post_call_analysis_data.filter((f) => !names.has(f.name));
  assert.match(checkLiveAgentSetup({ agent, llm, masterLlmId: 'm' }).detail, /job details/);
});

test("a client's trade comes from their site file, not the type declaration beside it", () => {
  const dir = mkdtempSync(join(tmpdir(), 'trade-'));
  try {
    writeFileSync(join(dir, 'site.ts'), 'interface M { industry?: string; }\nexport const CONTENT = { _meta: { "industry": "hvac" } };');
    mkdirSync(join(dir, 'site-2'));
    assert.equal(readTrade(dir), 'hvac');
    assert.equal(readTrade(join(dir, 'site-2')), 'hvac', 'an enterprise site reads the shared file');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.equal(tradeFor('Roofing'), null);
  assert.equal(tradeFor(undefined), null);
});

test('the generator is told the block is added, so it writes no danger lines of its own', async () => {
  const { promptGeneratorSystem, loadIntake } = await import('../onboard.js');
  const content = (await loadIntake(resolve(ROOT, 'test/fixtures/intake/fixture-growth/site.ts'))).sites[0];
  const sys = promptGeneratorSystem({ ...content, _meta: { ...content._meta, industry: 'hvac' } }, { callbacks: true });
  assert.match(sys, /ADDED FOR YOU: a fixed block is put at the top of QUALIFICATION/);
  assert.doesNotMatch(sys, /[[\]]/);
});

test('spam is only ever claimed when it is plain, and an agent that never asks is flagged', () => {
  const { business, prompt } = prompts.live_growth;
  const f = buildPostCallAnalysisData(business).find((x) => x.name === 'caller_type');
  assert.deepEqual([f.type, f.choices], ['enum', ['customer', 'spam', 'unsure']]);
  assert.match(f.description, /"spam" ONLY if/);
  const llm = { llm_id: 'llm_own', begin_message: inboundOpeningLine(business), general_prompt: prompt };
  const agent = { post_call_analysis_data: buildPostCallAnalysisData(business).filter((x) => x.name !== 'caller_type'), voicemail_option: VOICEMAIL_OPTION, ...SIGNED_RECORDING_SETTINGS, ...RECORDING_RETENTION_SETTINGS, ...WEBHOOK_EVENT_SETTINGS };
  assert.match(checkLiveAgentSetup({ agent, llm, masterLlmId: 'm' }).detail, /possible spam/);
});
