// The copywriter writes the lead form's heading (hero.formLabel), and never about a quote (Xander,
// 2026-11-20: "My line is the default, copywriter can still write the headings but it never writes
// anything about a quote"). _e2e_test_starter's generated heading read "Tell us about your car and
// we'll send you a quote.", on a Starter site whose owner replies to an inquiry, not a quote request.
//
// Two layers, so the rule can't drift: the prompt says it, and applyGeneratedCopy refuses a generated
// heading that mentions a quote anyway. A refused heading is simply not written: the field keeps what
// it had, and on Starter an empty one shows his default, "Tell us what you need".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyGeneratedCopy } from '../src/lib/copy-brief/apply-generated.ts';
import { sectionInstructionLine, countsFor } from '../src/lib/copy-brief/compile.ts';
import { mentionsQuote } from '../src/lib/copy-brief/form-heading.ts';
import { presetFor } from '../src/lib/verticals.ts';

const base = presetFor('car-detailing');
const gen = (formLabel) => applyGeneratedCopy(base, { hero: { headline: 'Car detailing in Orlando', formLabel } }, new Set(['hero']));

test('quote language, in any of its forms', () => {
  for (const s of [
    "Tell us about your car and we'll send you a quote.", 'Get a free quote', 'Free quotes, no obligation', 'Quote request',
    'Request a quotation', 'Get a free estimate', 'Estimates in 24 hours', "We'll quote it today", 'Quoting is free',
  ]) assert.ok(mentionsQuote(s), s);
  for (const s of ['Tell us what you need', 'Tell us about your car', 'Book your detail', 'What needs cleaning?']) assert.ok(!mentionsQuote(s), s);
});

test('a generated heading that mentions a quote is refused, and the rest of the hero kept', () => {
  const g = gen("Tell us about your car and we'll send you a quote.");
  assert.equal(g.hero.headline, 'Car detailing in Orlando');
  assert.equal('formLabel' in g.hero, false);
  assert.equal('formLabel' in gen('Get a free estimate today').hero, false);
});

test('a generated heading with no quote in it is written as before', () => {
  assert.equal(gen('Tell us about your car').hero.formLabel, 'Tell us about your car');
});

test('the copywriter is told the rule', () => {
  const line = sectionInstructionLine('hero', countsFor(base));
  assert.match(line, /formLabel \(the heading over the lead form; never anything about a quote or an estimate\)/);
});
