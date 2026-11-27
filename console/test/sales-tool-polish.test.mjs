// The Sales tool's polish pass (Xander, 2026-11-15). Most of it was about the Site preview tab and
// the full-page preview, removed on 2026-11-27 when the trade mockups replaced them; what stays is
// the search field.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const code = (rel) => read(rel).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

test('a search field with an icon inside keeps its text clear of the icon', () => {
  // globals.css styles `.onboard-chrome input[type='text'|'search']` with `padding: 0 12px` outside
  // a layer, which beats Tailwind's `pl-9`: the placeholder ran under the magnifying glass. The
  // padding is inline, as IndexControls already does.
  const tool = code('components/leads/SalesTool.tsx');
  assert.match(tool, /placeholder=\{UI\.search\}[\s\S]{0,400}style=\{\{ paddingLeft: 36, paddingRight: 48,/);
  // Client Lead Cards' search has no type attribute, so that rule never matches it: nothing to change.
  assert.match(code('components/picker/IndexControls.tsx'), /style=\{\{ paddingLeft: 34 \}\}/);
});
