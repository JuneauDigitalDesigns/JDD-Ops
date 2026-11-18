/**
 * The Build Studio's Templates popover stays fully on screen.
 *
 * Shipped bug (Xander, 2026-11-18): the popover was placed at the Templates button's left edge,
 * up to 680px wide. The button sits at the right of the toolbar, so the popover ran off the
 * right edge of the window.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { popoverPosition } from '../src/lib/popoverPosition.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STUDIO = readFileSync(resolve(CONSOLE, 'src/app/c/[slug]/build/PageStudio.tsx'), 'utf8');
const MARGIN = 12;

/** A Templates button near the right of the toolbar, as laid out at this viewport width. */
const buttonAt = (vw) => ({ left: vw - 420, right: vw - 320, bottom: 52 });

test('on screen at every window width, button where the toolbar puts it', () => {
  for (let vw = 320; vw <= 3840; vw += 20) {
    const anchor = buttonAt(vw);
    const p = popoverPosition(anchor, vw, 680);
    assert.ok(p.left >= MARGIN, `left edge on screen at ${vw}px (${p.left})`);
    assert.ok(p.left + p.width <= vw - MARGIN, `right edge on screen at ${vw}px (${p.left + p.width})`);
    assert.equal(p.top, anchor.bottom + 6);
  }
});

test('keeps 680px when there is room, shrinks only when there is not', () => {
  assert.equal(popoverPosition(buttonAt(1440), 1440, 680).width, 680);
  assert.equal(popoverPosition(buttonAt(500), 500, 680).width, 500 - MARGIN * 2);
});

test('opens under the button’s left edge when that fits, else under its right edge', () => {
  assert.equal(popoverPosition({ left: 100, right: 200, bottom: 40 }, 1440, 680).left, 100);
  // Right-aligned to the button: the old rule put this at 1020, running to 1700 on a 1440 screen.
  assert.equal(popoverPosition({ left: 1020, right: 1120, bottom: 40 }, 1440, 680).left, 1120 - 680);
});

test('PageStudio places the popover with popoverPosition, on open and on resize', () => {
  assert.match(STUDIO, /popoverPosition\(r, document\.documentElement\.clientWidth, TEMPLATES_WIDTH\)/);
  assert.match(STUDIO, /window\.addEventListener\('resize', placeTemplates\)/);
  assert.match(STUDIO, /width: templatesPos\.width/);
  assert.doesNotMatch(STUDIO, /setTemplatesPos\(\{ top: r\.bottom \+ 6, left: r\.left \}\)/);
});
