// The lead card's Notes (Xander, 2026-11-18):
//   Notes runs across the whole bottom of the card; Plan and Files sit under "On file for the
//   preview", in the right column; this holds with the sales tool open or closed;
//   clicking one of the lead's own images in a note opens it full screen: the image alone, scaled
//   to fit the viewport on a dark backdrop, closed by a floating X, Esc or a backdrop click, with the
//   focus inside while it's open and back on the image after; instant under reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOTES_UI } from '../src/lib/notesCopy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const MODAL = read('components/leads/LeadModal.tsx');
const EDITOR = read('components/leads/NotesEditor.tsx');
const BOX = read('components/leads/NoteImageLightbox.tsx');
const { onPicture } = await import('../src/components/leads/NoteImageLightbox.tsx').then((m) => (m.onPicture ? m : m.default));

/** The Overview's markup, from its tab to the next one. */
const overview = MODAL.slice(MODAL.indexOf("activeTab === 'overview'"), MODAL.indexOf("activeTab === 'business'"));
const at = (s) => overview.indexOf(s);

test('Notes runs across the card\'s bottom; Plan and Files sit under On file, in the right column', () => {
  const grid = at('<div className="grid grid-cols-2 gap-x-5">');
  const right = overview.indexOf('<div className="flex flex-col gap-5">', overview.indexOf('Delete lead'));
  const onFile = at('{CARD.onFile}');
  const plan = at('>Plan</div>');
  const files = at('<LeadFiles leadId={lead.id} />');
  const notes = at('<section data-lead-notes=""');
  assert.ok(grid > 0 && right > grid, 'two columns, the right one after Contact Info');
  assert.ok(right < onFile && onFile < plan && plan < files, 'On file, then Plan, then Files, in the right column');
  // Notes comes after the two columns close: a section of its own across the full width.
  const gridEnd = overview.lastIndexOf('</div>\n              </div>', notes);
  assert.ok(gridEnd > files && gridEnd < notes, 'Notes is outside the two columns');
  assert.match(overview, /<\/div>\n              <\/div>\n\n              <section data-lead-notes="" className="flex min-h-\[200px\] flex-1 flex-col">/);
  // It takes the room left, with the tool or without (no toolOpen in the Overview's layout), inside
  // a body exactly the card's height on Overview, so it never grows past the card's bottom.
  assert.match(overview, /<div className="flex min-h-0 flex-1 flex-col gap-5">/);
  assert.match(MODAL, /<div className=\{`flex flex-col px-5 py-4 \$\{activeTab === 'overview' \? 'h-full' : 'min-h-full'\}`\}>/);
  assert.ok(!/toolOpen/.test(overview.slice(0, notes + 400)));
  // Contact Info stays on the left; nothing of Plan or Files is left there.
  const left = overview.slice(grid, right);
  assert.match(left, /Contact Info/);
  assert.ok(!/PlanPills|LeadFiles/.test(left));
});

test('a click on one of the lead\'s own images opens the preview; the editor still selects it, for the focus to return', () => {
  assert.match(EDITOR, /handleClickOn: \(_view, _pos, node, _nodePos, _event, direct\) => \{\s*if \(!direct \|\| node\.type\.name !== 'image'\) return false;\s*const src = node\.attrs\.src as string \| null;\s*if \(!noteImageAllowed\(src, leadId\)\) return false;/);
  assert.match(EDITOR, /openLightboxRef\.current\(\{ src: src as string, alt: \(node\.attrs\.alt as string \| null\) \?\? '' \}\);\s*return false;/);
  assert.match(EDITOR, /function closeLightbox\(\) \{\s*setLightbox\(null\);[\s\S]{0,400}setTimeout\(\(\) => editorRef\.current\?\.view\.focus\(\), 0\);/);
  assert.match(EDITOR, /\{lightbox && <NoteImageLightbox src=\{lightbox\.src\} alt=\{lightbox\.alt\} onClose=\{closeLightbox\} \/>\}/);
});

test('the preview: full screen over everything, the image scaled to fit, a floating X; Esc, X and backdrop close it', () => {
  assert.match(BOX, /className="fixed inset-0 z-\[200\]"/, 'over the lead card (z 70) and the sales tool');
  assert.match(BOX, /style=\{\{ background: 'rgba\(8,8,10,0\.92\)' \}\}/);
  assert.match(BOX, /className="absolute inset-0 block h-full w-full object-contain"/, 'fills the viewport, scaled to fit, no frame');
  assert.match(BOX, /aria-label=\{NOTES_UI\.closeImage\}\s*onClick=\{\(\) => closeRef\.current\(\)\}/);
  assert.match(BOX, /top: 'max\(16px, env\(safe-area-inset-top, 0px\)\)',\s*right: 'max\(16px, env\(safe-area-inset-right, 0px\)\)'/);
  // Esc closes the preview alone, before the card's and the tool's own Esc listeners.
  assert.match(BOX, /if \(e\.key === 'Escape'\) \{\s*e\.preventDefault\(\);\s*e\.stopImmediatePropagation\(\);\s*closeRef\.current\(\);/);
  assert.match(BOX, /window\.addEventListener\('keydown', onKey, true\);/);
  // A click beside the picture closes; a click on it doesn't.
  assert.match(BOX, /if \(!onPicture\(e\.currentTarget, e\.clientX, e\.clientY\)\) closeRef\.current\(\);/);
  const img = (w, h, nw, nh) => ({ naturalWidth: nw, naturalHeight: nh, getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }) });
  // A wide picture in a tall window: bands above and below.
  const wide = img(1000, 800, 2000, 1000); // shown 1000×500, from y 150 to 650
  assert.equal(onPicture(wide, 500, 400), true);
  assert.equal(onPicture(wide, 500, 100), false);
  assert.equal(onPicture(wide, 500, 700), false);
  // A small picture is scaled up to fit, not left small.
  const small = img(1000, 800, 100, 100); // shown 800×800, from x 100 to 900
  assert.equal(onPicture(small, 150, 400), true);
  assert.equal(onPicture(small, 50, 400), false);
  // Its events stop at the preview: React bubbles a portal's events to the note.
  assert.match(BOX, /onClick=\{\(e\) => e\.stopPropagation\(\)\}/);
});

test('the focus goes into the preview and stays there; reduced motion makes it instant', () => {
  assert.match(BOX, /closeBtn\.current\?\.focus\(\{ preventScroll: true \}\);/);
  assert.match(BOX, /\} else if \(e\.key === 'Tab'\) \{\s*\/\/[^\n]*\n\s*e\.preventDefault\(\);\s*closeBtn\.current\?\.focus\(\);/);
  assert.match(BOX, /role="dialog"\s*aria-modal="true"\s*aria-label=\{alt \|\| NOTES_UI\.imagePreview\}/);
  assert.match(BOX, /const reduce = Boolean\(useReducedMotion\(\)\);/);
  assert.match(BOX, /const fade = \{ duration: reduce \? 0 : 0\.16 \};/);
  assert.match(BOX, /initial=\{reduce \? false : \{ opacity: 0 \}\}/);
  assert.equal(NOTES_UI.closeImage, 'Close');
  assert.equal(NOTES_UI.imagePreview, 'Image preview');
});
