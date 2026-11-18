/**
 * Which column or card a lead dragged on the board is over (2026-11-18).
 *
 * The droppable under the pointer comes first: a card when the pointer is on one (so a column still
 * reorders), else the column itself. Only away from every droppable (the gap between two columns)
 * does the nearest by corners decide, as before.
 *
 * closestCorners alone measured the dragged card against each droppable's four corners. Once every
 * column ran the full height of the board, a short column's top corners were far from a card held
 * low in it, the card's own slot back in the long column scored closer, and a drop from the bottom
 * of a long column into a short one went nowhere (test/board-scroll.test.mjs, from a real drag).
 */
import { closestCorners, pointerWithin, type CollisionDetection } from '@dnd-kit/core';

export const boardCollision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  return within.length ? within : closestCorners(args);
};
