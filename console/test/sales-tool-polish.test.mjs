// Xander's front-to-back test of the Sales tool's Site preview tab and the full-page preview
// (2026-11-15), after #125:
//   - "Preview their site" sat over a gap: the tool's "Press / to search. Esc closes." footer;
//   - ticking the word-for-word box saved the review (the form autosaved as you typed);
//   - a new review needed a "+" badge at the top right of the form;
//   - the preview's Areas opens a menu but showed no down arrow, unlike the template's dropdowns;
//   - the full-page preview had no visible way out: a floating X, like a chat widget's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PREVIEW, REVIEW_FORM } from '../src/lib/lead-sales-ui-copy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');
const code = (rel) => read(rel).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

test('the Site preview tab has no footer line under "Preview their site"', () => {
  const tool = code('components/leads/SalesTool.tsx');
  assert.match(tool, /\{tab !== 'preview' && \(\s*<div className="border-t border-rule px-4 py-2 text-\[11\.5px\] text-fg3">\{UI\.hint\}<\/div>/);
});

test('a review saves only from its Save button, enabled once complete and ticked', () => {
  const tab = code('components/leads/SitePreviewTab.tsx');
  // Typing and ticking change the draft only; nothing writes the list but saveReview.
  const setField = /function setField\([\s\S]*?\n  \}/.exec(tab)?.[0] ?? '';
  assert.ok(setField, 'setField exists');
  assert.ok(!/onPatch|persist\(/.test(setField), 'editing a field never saves');
  assert.ok(!/saveTimer|setTimeout/.test(tab), 'no autosave');
  assert.match(tab, /function saveReview\(\) \{[\s\S]*?onPatch\(\{ reviews: list \}\)/);
  assert.match(tab, /disabled=\{missing\.length > 0 \|\| savedNow\}[\s\S]{0,200}onClick=\{saveReview\}[\s\S]{0,120}\{REVIEW_FORM\.save\}/);
  assert.equal(REVIEW_FORM.save, 'Save review');
  assert.equal(REVIEW_FORM.needs(['name', 'the word-for-word tick']), 'To save, it needs: name, the word-for-word tick.');
  assert.ok(!('draft' in REVIEW_FORM), 'the autosave line is retired');
});

test('a "+" badge at the top right of the review form starts a new review', () => {
  const tab = code('components/leads/SitePreviewTab.tsx');
  assert.match(tab, /aria-label=\{REVIEW_FORM\.newReview\}[\s\S]{0,300}onClick=\{startNew\}/);
  assert.ok(!/>\{REVIEW_FORM\.newReview\}</.test(tab), 'the old "New review" text button is gone');
  assert.equal(REVIEW_FORM.newReview, 'New review');
});

test('the preview’s Areas menu shows a down arrow, like the template’s Services dropdown', () => {
  const preview = code('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /nav a\[href="\/areas"\]::after/);
  assert.match(preview, /AREAS_CARET_CSS/);
});

test('the full-page preview closes from a floating X as well as Esc, and nothing else overlays it', () => {
  assert.equal(PREVIEW.closeLabel, 'Close');
  const preview = code('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /aria-label=\{PREVIEW\.closeLabel\}[\s\S]{0,200}onClick=\{\(\) => closeRef\.current\(\)\}/);
  assert.match(preview, /className="fixed right-\[max\(16px,env\(safe-area-inset-right,0px\)\)\] z-\[121\]/);
  // Just below the site's own header, so it never covers the nav's menu button on a phone (found
  // live at 390px: the X sat on the template's hamburger).
  assert.match(preview, /style=\{\{\s*top: closeTop,/);
  assert.match(preview, /querySelector\('nav'\)\?\.getBoundingClientRect\(\)\.bottom/);
  // The site and the X; no bar, label or toggle above the site.
  const portal = /return createPortal\(([\s\S]*?)document\.body/.exec(preview)?.[1] ?? '';
  assert.equal((portal.match(/<button/g) ?? []).length, 1, 'one control over the site: the X');
});
