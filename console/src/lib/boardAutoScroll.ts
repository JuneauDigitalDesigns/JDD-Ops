/**
 * Edge scrolling while a card is dragged on the leads board (Xander, 2026-11-18: columns that
 * scroll on their own). Near the top or bottom of a column scrolls that column; near the left or
 * right of the board scrolls the board. The closer to the edge (or past it), the faster.
 *
 * Pure: LeadBoard calls it every frame of a drag with the pointer and the container's edges.
 */

/** How far in from an edge the scrolling starts, in px. */
export const EDGE_PX = 56;
/** The fastest scroll, in px per frame. */
export const MAX_STEP_PX = 18;

/**
 * The scroll step for a pointer at `pos` in a container running from `start` to `end`: negative
 * near (or before) the start, positive near (or past) the end, 0 in between.
 */
export function edgeScrollStep(pos: number, start: number, end: number, edge = EDGE_PX, max = MAX_STEP_PX): number {
  if (end - start <= edge * 2) edge = Math.max(8, (end - start) / 3);
  if (pos < start + edge) return -Math.ceil(max * Math.min(1, (start + edge - pos) / edge));
  if (pos > end - edge) return Math.ceil(max * Math.min(1, (pos - (end - edge)) / edge));
  return 0;
}
