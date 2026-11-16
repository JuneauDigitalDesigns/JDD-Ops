/**
 * The server's sanitizer for lead notes (2026-11-16). PATCH /api/leads runs it before a note is
 * saved, and GET /api/leads before a note is sent to the card, so the editor never receives
 * anything the allowlist doesn't hold. Server side only: sanitize-html (and postcss under it) stays
 * out of the browser bundle.
 *
 * The allowlist is NOTE_ALLOWLIST in lib/notesHtml.ts: block and inline tags the editor makes, links
 * on http(s), mailto and tel only, and a span's font-family and font-size limited to the console's
 * own fonts and the toolbar's sizes. No scripts, event handlers, iframes, images, classes or ids.
 *
 * Pinned at sanitize-html 2.17.5: 2.17.6 and later need Node 22.12+ (they `require()` an ESM-only
 * htmlparser2), and the console runs on Node 22.0.
 */

import sanitizeHtml from 'sanitize-html';
import { MAX_NOTE_HTML, NOTE_ALLOWLIST, isHtmlNote, noteIsBlank } from './notesHtml';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: NOTE_ALLOWLIST.tags,
  allowedAttributes: { a: ['href', 'target', 'rel'], span: ['style'] },
  allowedSchemes: NOTE_ALLOWLIST.schemes,
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  allowedStyles: {
    span: Object.fromEntries(
      Object.entries(NOTE_ALLOWLIST.styles).map(([prop, values]) => [prop, values.map((v) => new RegExp(`^${escapeRe(v)}$`))]),
    ),
  },
  // Everything outside the list goes, its text kept; a script's or style's text goes with it.
  disallowedTagsMode: 'discard',
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'embed', 'template'],
  transformTags: {
    // Every link opens in a new tab and passes no opener or referrer.
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...(attribs.href ? { href: attribs.href } : {}), target: '_blank', rel: 'noopener noreferrer nofollow' },
    }),
    // The editor's own bold and italic are <strong> and <em>; pasted <b> and <i> become them.
    b: 'strong',
    i: 'em',
  },
  // A span whose style was refused stays as a bare <span>: its words are never dropped with it.
};

/** A note as stored: an HTML note sanitized, a plain-text note left exactly as it is. */
export function sanitizeNote(stored: string): string {
  if (!isHtmlNote(stored)) return stored;
  return sanitizeHtml(stored, OPTIONS);
}

export type NoteInput = { ok: true; notes: string | undefined } | { ok: false; error: string };

/**
 * What PATCH stores for a `notes` value. `undefined` means "no change": a blank note never
 * overwrites a stored one, the same rule as the card's other fields.
 */
export function parseNoteInput(v: unknown): NoteInput {
  if (v === undefined || v === null) return { ok: true, notes: undefined };
  if (typeof v !== 'string') return { ok: false, error: 'notes must be a string.' };
  if (v.length > MAX_NOTE_HTML) return { ok: false, error: `notes must be at most ${MAX_NOTE_HTML} characters.` };
  const clean = sanitizeNote(v);
  if (noteIsBlank(clean)) return { ok: true, notes: undefined };
  return { ok: true, notes: clean };
}

/** A lead on its way to the browser: its notes sanitized. Every route that returns a lead uses it. */
export function withSanitizedNotes<T extends { notes?: string }>(lead: T): T {
  return typeof lead.notes === 'string' ? { ...lead, notes: sanitizeNote(lead.notes) } : lead;
}
