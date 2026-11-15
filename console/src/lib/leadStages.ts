/**
 * The rules for where a lead may be on the board (Xander, 2026-11-15, board mockup v4 and his
 * answers on it). Pure and client-safe: the board, the card, the API and leadQueue.ts all read
 * these, so a rule cannot differ between what the screen allows and what the server stores.
 *
 *   - There is no "won". A lead the close wizard converts is a New client (`client`), and nothing
 *     else makes one: no drag, no PATCH, no name match.
 *   - A New client is locked. Its only move is to Client Lead Cards, 24 hours after it converted,
 *     done lazily when the board loads.
 *   - Until then a drop on New client only asks to open the close wizard; the lead keeps its stage.
 *   - Add to calendar moves a lead to Scheduled once the event exists, and never moves a client.
 *
 * Records written before 2026-11-15 carry qualified, quoted or won. They are read through
 * `normaliseStage` (the approved mapping table) and saved with the new value on their next write.
 */
import type { LeadStage, QueuedLead } from './leadTypes';

type StageFields = Pick<QueuedLead, 'convertedSlug' | 'clientRecordId'> & {
  stage: LeadStage | string;
  activity?: QueuedLead['activity'];
  becameClientAt?: number;
  clientCardsAt?: number;
};

/** The board's four columns, in order. Lost sits beside them as a rail. */
export const BOARD_STAGES = ['new', 'contacted', 'scheduled', 'client'] as const satisfies readonly LeadStage[];

/** The stages a person may move a lead to. `client` is the conversion's alone. */
export const MOVABLE_STAGES = ['new', 'contacted', 'scheduled', 'lost'] as const satisfies readonly LeadStage[];
export type MovableStage = (typeof MOVABLE_STAGES)[number];

/** A New client leaves the board this long after it converted. */
export const CLIENT_CARDS_AFTER_MS = 24 * 60 * 60 * 1000;

/** True when a client folder or record stands behind the lead: it converted. */
export function hasClient(lead: Pick<StageFields, 'convertedSlug' | 'clientRecordId'>): boolean {
  return Boolean(lead.convertedSlug || lead.clientRecordId);
}

/**
 * The lead's stage under the 2026-11-15 board. A lead with a client behind it is a New client
 * whatever its stored stage says; won without one is a sale in progress, so Scheduled.
 */
export function normaliseStage(lead: StageFields): LeadStage {
  if (hasClient(lead)) return 'client';
  switch (lead.stage) {
    case 'new':
    case 'contacted':
    case 'scheduled':
    case 'lost':
      return lead.stage;
    case 'qualified':
      return 'contacted';
    case 'quoted':
    case 'won':
      return 'scheduled';
    default:
      // `client` with nothing behind it cannot come from the conversion; treat it as unworked.
      return 'new';
  }
}

/** Why a move is refused, or null when it is allowed. */
export function stageMoveError(lead: StageFields, to: LeadStage | string): string | null {
  if (normaliseStage(lead) === 'client') return 'A New client stays where it is.';
  if (to === 'client') return 'Only the close wizard makes a lead a New client.';
  if (!(MOVABLE_STAGES as readonly string[]).includes(to)) return `Unknown stage "${to}".`;
  return null;
}

/**
 * What a drop on the board does. Within a column it reorders; onto New client it asks to open
 * the close wizard and moves nothing; a client card does not move at all.
 */
export function dropAction(from: LeadStage, to: LeadStage): 'move' | 'ask-close' | 'none' {
  if (from === 'client') return 'none';
  if (to === 'client') return 'ask-close';
  return 'move';
}

/** When it became a client: the conversion's stamp, or for older leads the "converted" line. */
export function becameClientAt(lead: StageFields): number | null {
  if (typeof lead.becameClientAt === 'number') return lead.becameClientAt;
  const line = (lead.activity ?? []).filter((a) => a.kind === 'converted').pop();
  return line ? line.at : null;
}

/** Already moved off the board, into Client Lead Cards. */
export function inClientCards(lead: Pick<StageFields, 'clientCardsAt'>): boolean {
  return typeof lead.clientCardsAt === 'number';
}

/**
 * Due to leave the board. A client converted before the stamp existed, with no "converted" line
 * either, has been a client for longer than anyone can tell, so it is due at once.
 */
export function dueForClientCards(lead: StageFields, now: number): boolean {
  if (normaliseStage(lead) !== 'client' || inClientCards(lead)) return false;
  const at = becameClientAt(lead);
  return at === null || now - at > CLIENT_CARDS_AFTER_MS;
}

/**
 * The stage a confirmed calendar event moves a lead to, or null for none: no confirmed event,
 * already Scheduled, or a client (New client or Client Lead Cards), which never moves.
 */
export function stageAfterConfirmedEvent(lead: StageFields, confirmed: boolean): LeadStage | null {
  if (!confirmed) return null;
  const stage = normaliseStage(lead);
  if (stage === 'client' || stage === 'scheduled' || inClientCards(lead)) return null;
  return 'scheduled';
}

/**
 * Counted by the home page's Leads badge: a lead still in New that arrived after Live Leads was
 * last opened (`since`, the board's arrival stamp). Never one moved on, a client or a stored won.
 */
export function countsAsNewArrival(lead: StageFields & { receivedAt: number }, since: number): boolean {
  return lead.receivedAt > since && normaliseStage(lead) === 'new' && !inClientCards(lead);
}
