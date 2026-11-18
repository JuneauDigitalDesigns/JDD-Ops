/**
 * How the sales tool opens and closes beside the lead card (Xander, 2026-11-18):
 *   opening: the lead card first grows a little, then the sales tool fades and slides in from the
 *            right;
 *   closing with the tool's own close (its X, Esc, the card's tab): the exact reverse, the tool
 *            fades and slides out, then the card shrinks back;
 *   clicking outside the lead card closes everything at once, as before (the card unmounts; this
 *            machine isn't involved);
 *   with prefers-reduced-motion, each step happens at once.
 *
 * One phase at a time:
 *   closed  → the card at its own size, no tool;
 *   growing → the card growing into its tool size, the tool not shown yet;
 *   open    → the tool shown beside (or over) the grown card;
 *   leaving → the tool animating out, the card still grown.
 *
 * Pure and client-safe: LeadModal drives it, test/sales-tool-motion.test.mjs holds it.
 */

export type ToolPhase = 'closed' | 'growing' | 'open' | 'leaving';
export type ToolEvent = 'open' | 'close' | 'toggle' | 'grown' | 'gone';

/** The card's growth, in ms: the tool comes in when it's done. */
export const CARD_GROW_MS = 200;
/** The tool's own fade and slide, in seconds (framer-motion's unit). */
export const TOOL_IN_S = 0.24;
export const TOOL_OUT_S = 0.18;
/** How far the tool slides, in px: in from the right, out to the right. */
export const TOOL_SLIDE_PX = 24;

export function nextToolPhase(phase: ToolPhase, event: ToolEvent, reduceMotion: boolean): ToolPhase {
  if (event === 'toggle') return nextToolPhase(phase, phase === 'growing' || phase === 'open' ? 'close' : 'open', reduceMotion);
  switch (event) {
    case 'open':
      if (phase === 'closed') return reduceMotion ? 'open' : 'growing';
      // Reopened while it was leaving: the card is already grown, so the tool comes straight back.
      if (phase === 'leaving') return 'open';
      return phase;
    case 'close':
      if (phase === 'open') return reduceMotion ? 'closed' : 'leaving';
      // Closed before the tool came in: nothing to animate out, the card shrinks back.
      if (phase === 'growing') return 'closed';
      return phase;
    case 'grown':
      return phase === 'growing' ? 'open' : phase;
    case 'gone':
      return phase === 'leaving' ? 'closed' : phase;
  }
  return phase;
}

/** The card is at its tool size in every phase but closed. */
export const cardGrown = (phase: ToolPhase) => phase !== 'closed';
/** The tool is on screen (or animating in) only when open. */
export const toolShown = (phase: ToolPhase) => phase === 'open';
