// The lead card's sales tool (Xander, 2026-11-14, mockup v3.3 approved).
//
// The instant site preview this file used to cover was removed on 2026-11-27, when the trade
// mockups replaced it (Leads Board v5: a lead's site is built on its trade's mockup). What stays:
//   - Esc closes only the box it was pressed in;
//   - the review form's words are Intake › Reviews' own, never reworded;
//   - the approved words, as approved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REVIEW_FORM, TOOL, CARD, PHOTO_REASON, restrictedBanner } from '../src/lib/lead-sales-ui-copy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

// Found clicking through (2026-11-14): Esc in an empty "+ Add new" box closed the whole card.
test('Esc closes only the box it was pressed in', () => {
  const modal = read('components/leads/LeadModal.tsx');
  assert.match(modal, /e\.key !== 'Escape' \|\| e\.defaultPrevented\) return;\s*tryClose\(\)/);
  for (const rel of ['components/leads/LeadModal.tsx', 'components/leads/BusinessTab.tsx']) {
    const src = read(rel);
    const handlers = src.match(/if \(e\.key === 'Escape'\) \{[^}]*\}/g) ?? [];
    assert.ok(handlers.length > 0, `${rel} has an Esc handler`);
    for (const h of handlers) assert.match(h, /e\.preventDefault\(\)/, `${rel}: ${h}`);
  }
});

test('the review form uses Intake › Reviews’ own words', () => {
  const intake = read('components/wizard/intake/ReviewsStep.tsx');
  const intakeLib = read('lib/review-draft.ts');
  const words = [
    REVIEW_FORM.source, REVIEW_FORM.link, REVIEW_FORM.name, REVIEW_FORM.text, REVIEW_FORM.tick, REVIEW_FORM.saved,
    REVIEW_FORM.newReview, REVIEW_FORM.edit, REVIEW_FORM.remove, REVIEW_FORM.notRecorded, ...Object.values(REVIEW_FORM.sourceLabel),
  ];
  for (const w of words) assert.ok(intake.includes(w), `"${w}" is not in ReviewsStep.tsx`);
  // Save review and its status line (2026-11-15): the same words in both forms.
  assert.ok(intake.includes(`>${REVIEW_FORM.save}<`), 'the save button');
  assert.ok(intake.includes(REVIEW_FORM.needs(['{missing}']).split('{missing}')[0]), 'the status line');
  assert.ok(intakeLib.includes('the word-for-word tick'));
});

test('the approved words, as approved (spot check of the lines a lead sees)', () => {
  assert.equal(TOOL.count(1, 'review', 'reviews'), '1 review');
  assert.equal(TOOL.count(2, 'review', 'reviews'), '2 reviews');
  assert.equal(CARD.addNew, '+ Add new');
  assert.equal(CARD.townPlaceholder, 'Town, ST');
  assert.equal(PHOTO_REASON['too-small'], 'too small');
  assert.equal(restrictedBanner('ME', 'mainTown'), 'Main town is in Maine. No clients in Maine, Utah or California for now.');
  const copy = read('lib/lead-sales-ui-copy.ts').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/[–—]/.test(copy), 'no dashes in the copy');
});
