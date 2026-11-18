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
import { PREVIEW, REVIEW_FORM, TOOL } from '../src/lib/lead-sales-ui-copy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const code = (rel) => read(rel).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

test('the Site preview has no footer line under "Preview their site"', () => {
  // It moved to the board's Site preview window (2026-11-18), which ends on the Preview section;
  // the sales tool's hint line now shows on every one of its tabs.
  assert.ok(!/UI\.hint/.test(code('components/leads/BoardSitePreview.tsx')));
  assert.match(code('components/leads/SalesTool.tsx'), /<\/div>\n+ {6}<div className="border-t border-rule px-4 py-2 text-\[11\.5px\] text-fg3">\{UI\.hint\}<\/div>\n {4}<\/motion\.aside>/);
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

// Since 2026-11-18 the Areas menu and its down arrow are the template nav's own (#169), the same
// component as the Services dropdown; the preview draws neither (test/preview-wiring.test.mjs).
test('the preview’s Areas menu is the template’s own dropdown, not one the preview draws', () => {
  const preview = code('components/leads/preview/LeadSitePreview.tsx');
  assert.ok(!/nav a\[href="\/areas"\]::after|AREAS_CARET_CSS|data-lp-areas/.test(preview));
});

test('the full-page preview closes from a floating X as well as Esc, and nothing else overlays it', () => {
  assert.equal(PREVIEW.closeLabel, 'Close');
  const preview = code('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /aria-label=\{PREVIEW\.closeLabel\}[\s\S]{0,200}onClick=\{\(\) => closeRef\.current\(\)\}/);
  assert.match(preview, /className="fixed right-\[max\(16px,env\(safe-area-inset-right,0px\)\)\] z-\[121\]/);
  // In the corner, nudged down only off a header control it would cover (closeButtonTop).
  assert.match(preview, /style=\{\{\s*top: closeTop,/);
  assert.match(preview, /setCloseTop\(closeButtonTop\(/);
  // The site and the X; no bar, label or toggle above the site.
  const portal = /return createPortal\(([\s\S]*?)document\.body/.exec(preview)?.[1] ?? '';
  assert.equal((portal.match(/<button/g) ?? []).length, 1, 'one control over the site: the X');
});

// Xander, 2026-11-15, second pass: "there is still a small gap under the section that contains the
// preview their site button. also the copy for that button should just be "preview site", the
// search bar has the magnifying glass overlapping the "Se" in "Search what they said"".
test('the Preview site section sits flush with the panel bottom, whatever the scroll', () => {
  const tab = code('components/leads/SitePreviewTab.tsx');
  // A sticky child stops at its scroll container's padding edge: bottom-0 in a p-4 body floated
  // 16px up while there was more to scroll. -bottom-4 meets the edge; mt-auto pins a short tab.
  assert.match(tab, /className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex flex-col/);
  assert.match(code('components/leads/BoardSitePreview.tsx'), /className="no-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto p-4"/);
});

test('the button reads "Preview site"', () => {
  assert.equal(TOOL.preview, 'Preview site');
});

test('a search field with an icon inside keeps its text clear of the icon', () => {
  // globals.css styles `.onboard-chrome input[type='text'|'search']` with `padding: 0 12px` outside
  // a layer, which beats Tailwind's `pl-9`: the placeholder ran under the magnifying glass. The
  // padding is inline, as IndexControls already does.
  const tool = code('components/leads/SalesTool.tsx');
  assert.match(tool, /placeholder=\{UI\.search\}[\s\S]{0,400}style=\{\{ paddingLeft: 36, paddingRight: 48,/);
  // Client Lead Cards' search has no type attribute, so that rule never matches it: nothing to change.
  assert.match(code('components/picker/IndexControls.tsx'), /style=\{\{ paddingLeft: 34 \}\}/);
});

// Xander, 2026-11-15, third pass: "the X to leave the preview is not in the exact top right of the
// page like I asked". It goes in the corner, 16px in, and moves down only as far as it must to
// clear a header control it would sit on (the template's phone-menu button, at phone widths).
test('the preview X sits in the exact top-right corner unless a header control is there', async () => {
  const { closeButtonTop, CLOSE_INSET, CLOSE_SIZE } = await import('../src/lib/previewClose.ts');
  assert.equal(CLOSE_INSET, 16);
  assert.equal(CLOSE_SIZE, 44);
  assert.equal(closeButtonTop([], 1200), 16, 'nothing in the corner: the corner');
  // Desktop: the nav's last button ends 70px from the edge, clear of the X's 44px + 16px.
  assert.equal(closeButtonTop([{ left: 1010, right: 1130, top: 14, bottom: 54 }], 1200), 16);
  // Phone: the menu button sits in the corner, so the X drops just below it (8px gap).
  assert.equal(closeButtonTop([{ left: 334, right: 374, top: 14, bottom: 50 }], 390), 58);
  // Two stacked controls push it below both.
  assert.equal(closeButtonTop([{ left: 334, right: 374, top: 14, bottom: 50 }, { left: 330, right: 380, top: 56, bottom: 90 }], 390), 98);
});

test('the review form always shows Service and Town, before the tick and Save review', () => {
  const tab = code('components/leads/SitePreviewTab.tsx');
  assert.ok(!/services\.length > 0 \|\| towns\.length > 0/.test(tab), 'not hidden when the lead has none on file');
  const service = tab.indexOf('{REVIEW_FORM.service}');
  const town = tab.indexOf('{REVIEW_FORM.town}');
  const tick = tab.indexOf('{REVIEW_FORM.tick}');
  const save = tab.indexOf('{REVIEW_FORM.save}');
  assert.ok(service > 0 && town > service && tick > town && save > tick, 'service, town, tick, save');
});

// Found live at 390px: the frame's own resize event didn't fire when the window narrowed, and the X
// stayed on the menu button. It is measured again on the console window's resize and on any change
// in the frame page's size too.
test('the X is measured again whenever the preview changes size', () => {
  const preview = code('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /window\.addEventListener\('resize', measure\);/);
  assert.match(preview, /ro\.observe\(siteWin\.document\.documentElement\);/);
});
