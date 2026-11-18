/**
 * Lead notes as formatted text (2026-11-16): the format, and the two readings of a stored note.
 *
 * A note is stored as HTML, sanitized on the server against NOTE_ALLOWLIST (lib/notesSanitize.ts)
 * before it is saved and again before it is sent to the card. Notes written before this are plain
 * text, and they stay as they are until someone edits them: `noteToEditorHtml` opens one in the
 * editor line for line, and `noteToText` reads either kind as plain text for anything that needs text.
 *
 * Client-safe and dependency-free: the card's editor uses it, and the sanitizer reads the same lists.
 */

/** The fonts the console already loads (app/layout.tsx, next/font/local). Never next/font/google. */
export const NOTE_FONTS = [
  { id: 'hanken', label: 'Hanken Grotesk', css: 'var(--font-hanken)' },
  { id: 'big-shoulders', label: 'Big Shoulders Display', css: 'var(--font-big-shoulders)' },
  { id: 'dm-mono', label: 'DM Mono', css: 'var(--font-dm-mono)' },
] as const;

export const NOTE_SIZES = [
  { id: 'small', label: 'Small', css: '12px' },
  { id: 'large', label: 'Large', css: '16px' },
  { id: 'xlarge', label: 'Extra large', css: '20px' },
] as const;

/** Tags and attributes a stored note may hold. Everything else is stripped, text kept. */
export const NOTE_ALLOWLIST = {
  tags: ['p', 'br', 'h2', 'h3', 'strong', 'em', 'u', 'ul', 'ol', 'li', 'a', 'span'] as string[],
  /** Only http(s), mailto and tel links. */
  schemes: ['http', 'https', 'mailto', 'tel'] as string[],
  /** A span carries only these, and only the values above. */
  styles: {
    'font-family': NOTE_FONTS.map((f) => f.css),
    'font-size': NOTE_SIZES.map((s) => s.css),
  } as Record<string, string[]>,
};

/** The longest note the server stores, in characters of HTML. */
export const MAX_NOTE_HTML = 100_000;

const UUID_RE = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const NOTE_IMAGE_PATH = new RegExp(`^/api/leads/(${UUID_RE})/files/(${UUID_RE})$`, 'i');

/**
 * Images in Notes (2026-11-18): an <img> is kept only when its src is one of THIS lead's own files,
 * `/api/leads/{leadId}/files/{fileId}` (lib/leadFiles.ts, this machine's disk). Same origin, so
 * showing a note never asks another server for anything; never a remote address, a data: URI, a
 * srcset or another lead's file. The server's sanitizer (lib/notesSanitize.ts) and the editor's
 * image node (components/leads/NotesEditor.tsx) both hold to it.
 */
export function noteImageAllowed(src: unknown, leadId: string | null | undefined): boolean {
  if (typeof src !== 'string' || typeof leadId !== 'string') return false;
  const m = NOTE_IMAGE_PATH.exec(src);
  return Boolean(m && m[1].toLowerCase() === leadId.toLowerCase());
}

/** A note saved by the editor starts with one of its block tags; anything else is a plain-text note. */
export function isHtmlNote(stored: string | null | undefined): boolean {
  // An image is a block of its own, so a note can start with one (2026-11-18).
  return typeof stored === 'string' && /^\s*<(p|h2|h3|ul|ol|img)[\s>/]/i.test(stored);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A plain-text note as editor HTML: each line its own paragraph, blank lines kept, nothing read as markup. */
export function plainToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

/** What the editor opens with: an HTML note as stored (the server already sanitized it), a plain one line for line. */
export function noteToEditorHtml(stored: string | null | undefined): string {
  if (!stored) return '';
  return isHtmlNote(stored) ? stored : plainToHtml(stored);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

/** Either kind of note as plain text: one line per paragraph, heading and list item, tags gone. */
export function noteToText(stored: string | null | undefined): string {
  if (!stored) return '';
  if (!isHtmlNote(stored)) return stored;
  return stored
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<\/(p|h2|h3|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\n+$/, '');
}

/** Whether a note says anything: an empty editor ("<p></p>") is blank, and a blank never saves. */
export function noteIsBlank(stored: string | null | undefined): boolean {
  if (!stored) return true;
  if (!isHtmlNote(stored)) return !stored.trim();
  // An image is content: a note that is only a pasted screenshot isn't blank.
  if (/<img\s/i.test(stored)) return false;
  // Words only: tags, and the bullet noteToText gives a list item, don't count.
  return !noteToText(stored).replace(/•/g, '').replace(/&nbsp;| /g, ' ').trim();
}
