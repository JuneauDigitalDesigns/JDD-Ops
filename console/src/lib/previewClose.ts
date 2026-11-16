/**
 * Where the full-page preview's X sits (Xander, 2026-11-15: "in the exact top right of the page",
 * floating like a chat widget's launcher). In the corner, CLOSE_INSET in from the top and the
 * right, and moved down only as far as it must so it never sits on one of the site's header
 * controls: at phone widths that is the template's menu button, which lives in that same corner.
 *
 * Pure, so it is unit-tested (test/sales-tool-polish.test.mjs); LeadSitePreview measures the
 * controls in the preview frame and passes their boxes in.
 *
 * CLIENT-SAFE.
 */
export const CLOSE_INSET = 16;
export const CLOSE_SIZE = 44;
/** The gap kept between the X and a control it moves below. */
const GAP = 8;

export type Box = { left: number; right: number; top: number; bottom: number };

/** The X's top, in px from the top of the window, given the header controls and the window width. */
export function closeButtonTop(controls: Box[], viewportWidth: number): number {
  const right = viewportWidth - CLOSE_INSET;
  const left = right - CLOSE_SIZE;
  let top = CLOSE_INSET;
  // Move below whatever it would cover, then check again: a control below that one may be next.
  for (let moved = true, guard = 0; moved && guard < 20; guard++) {
    moved = false;
    for (const c of controls) {
      const across = c.right > left - GAP && c.left < right + GAP;
      const down = c.bottom > top - GAP && c.top < top + CLOSE_SIZE + GAP;
      if (across && down && c.bottom + GAP > top) {
        top = c.bottom + GAP;
        moved = true;
      }
    }
  }
  return top;
}
