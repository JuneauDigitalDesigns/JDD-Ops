// The sales tool against Terms of Service v6.0 (Xander, 2026-11-16), after the System tab rewrite:
//   - month to month only: no Annual toggle, no annual prices, no "2 months free";
//   - owner texts are opt-in and only after calls the receptionist handles (the live campaign, v1),
//     so the Plans row and the "can't answer" objection say so; their v2 wording waits, shown nowhere;
//   - no Spanish anywhere in the tool until the agents are bilingual (a separate session);
//   - the town pages line says exactly what Xander decided: launch only, real details per town,
//     Search Growth after that, no rankings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANT_ANSWER,
  CANT_ANSWER_V2,
  KEY_POINTS,
  OBJECTIONS,
  PLAN_ROWS,
  PLAN_ROW_TEXT,
  PLAN_ROW_TEXT_V2,
  PLAN_UI,
  TIERS,
  TEXT_LINE_V2,
  allVisibleCopy,
  keyPoint,
} from '../src/lib/sales-tool.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

test('month to month only: no annual prices, toggle or "2 months free"', () => {
  const all = allVisibleCopy().join('\n');
  for (const gone of ['Annual', '2 months free', '/yr', '$1,970', '$4,970', '$10,970', 'Monthly']) {
    assert.ok(!all.includes(gone), `"${gone}" is still in the sales tool`);
  }
  assert.deepEqual(Object.keys(PLAN_UI).sort(), ['perMonth', 'theirPick']);
  for (const t of TIERS) assert.deepEqual(Object.keys(t).sort(), ['id', 'line', 'monthly', 'name', 'setup']);
  const tool = code('components/leads/SalesTool.tsx');
  assert.ok(!/annual|setAnnual|aria-label="Billing"/i.test(tool), 'no annual state or billing toggle left');
  assert.match(tool, /\{t\.monthly\}\s*<small[^>]*>\s*\{PLAN_UI\.perMonth\}/);
});

test('the texts are opt-in and after calls, like the System tab', () => {
  const row = PLAN_ROWS.find((r) => r.label === PLAN_ROW_TEXT);
  assert.ok(row, 'the portal row uses PLAN_ROW_TEXT');
  assert.equal(PLAN_ROW_TEXT, 'Leads in the portal, with an opt-in text after each call');
  const cant = OBJECTIONS.find((o) => o.id === 'cant-answer');
  assert.equal(cant.answer, CANT_ANSWER);
  for (const line of [PLAN_ROW_TEXT, CANT_ANSWER, keyPoint('k10').line]) {
    assert.match(line, /opt.in/i, line);
    assert.match(line, /call/i, line);
    assert.ok(!/website|form|new lead/i.test(line), `no text for website leads yet: ${line}`);
  }
  // The point it answers is still there.
  assert.match(CANT_ANSWER, /It doesn't guess\./);
  assert.match(CANT_ANSWER, /puts the lead in your portal/);
});

test('the v2 wording is kept for later and shown nowhere', () => {
  const all = allVisibleCopy();
  for (const v2 of [TEXT_LINE_V2, PLAN_ROW_TEXT_V2, CANT_ANSWER_V2]) {
    assert.ok(!all.includes(v2), `${v2} is shown already`);
    assert.match(v2, /opt in|opt-in/i);
  }
  assert.match(PLAN_ROW_TEXT_V2, /new lead/);
  assert.match(CANT_ANSWER_V2, /if you opt in, texts you/);
});

test('no Spanish anywhere in the tool until the agents are bilingual', () => {
  const all = [...allVisibleCopy(), TEXT_LINE_V2, PLAN_ROW_TEXT_V2, CANT_ANSWER_V2].join('\n');
  assert.ok(!/spanish|español|bilingual/i.test(all), 'the agents are not bilingual yet');
});

// Town pages (Xander, 2026-11-16): in the base site at launch only, from the towns the onboarding
// wizard collects, each needing real details from that town; later pages are the Search Growth
// add-on after about three months of search data. Never a ranking promise.
test('the town pages line is honest: launch only, real details per town, Search Growth later, no rankings', () => {
  const towns = keyPoint('k12');
  assert.match(towns.line, /^At launch, /);
  assert.match(towns.line, /during onboarding/);
  assert.match(towns.line, /as long as we have real details from each one/);
  assert.match(towns.line, /Search Growth add-on/);
  assert.match(towns.line, /about three months of search data/);
  assert.match(towns.line, /We don't promise rankings\.$/);
  assert.ok(!/every town|all your towns|guarantee|top of google|first page|#1|number one/i.test(towns.line));
  // The only town claim on the tab is this line.
  const others = KEY_POINTS.filter((p) => p.id !== 'k12').map((p) => `${p.title} ${p.line}`).join('\n');
  assert.ok(!/\btown|location|area page|city/i.test(others));
});

test('no em-dashes or en-dashes in the new lines', () => {
  assert.deepEqual([PLAN_ROW_TEXT, PLAN_ROW_TEXT_V2, CANT_ANSWER, CANT_ANSWER_V2].filter((s) => /[–—]/.test(s)), []);
});
