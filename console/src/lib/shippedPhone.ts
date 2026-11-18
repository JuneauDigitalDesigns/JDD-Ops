/**
 * Copy quotes the number the site ships, never an old one of the client's.
 *
 * What happened (_e2e_test_starter, 2026-11-18): the copywriter wrote "Call (207) 318-1838" and
 * "Or call (207) 318-1838" into hero.secondaryCta and finalCta.secondary, from the brand.phone it
 * was given: the owner's own line from the intake. The site then shipped the receptionist's Twilio
 * number, (689) 314-5306 (the operator's edit, and the export's provisioned overlay). The SEO check
 * refused 6 numbers "not in the client's facts", rightly: the trap is every receptionist client's.
 *
 * It is worse than a refused export. The owner's line is CLIENT_FORWARD_PHONE, the number
 * /api/voice forwards to. Copy that quotes it sends callers straight to the owner, past the
 * receptionist: no forward, no AI fallback, no call log, nothing that reads as an error. That is
 * the failure CLAUDE.md records for brand.phone itself, and applyTwilioNumberToSite and the
 * export's provisioned overlay exist to stop it there. Copy is the same number in other words.
 *
 * Why here and not (only) in the copywriter's prompt: the number that ships is known only at the
 * export, after the provisioned overlay; a copywriter that runs before the number is bought can't
 * be told it. A prompt also can't fix copy already written, or typed by hand. So the rewrite is
 * made where the shipped number is final, and the Studio makes the same one with what it knows
 * (the intake's number), so its preview and SEO panel agree with the export.
 *
 * Only a number that is one of the client's OLD numbers is rewritten (the intake's, the Studio's
 * before the overlay, CLIENT_FORWARD_PHONE), matched as E.164 so any way of writing it counts. Any
 * other number is left for the SEO check to judge. Reviews and town notes are never touched: a
 * review is a customer's words and a note is a sourced fact, both kept word for word.
 *
 * CLIENT-SAFE: no Node imports (effectiveContent runs in the Studio).
 */
import { formatPhoneDisplay, toE164 } from '@jdd/schema';

/** A phone as copy writes it, the same run lib/scorePage.ts reads: (407) 555-0177, 407-555-0177,
 *  407.555.0177, +1 407 555 0177, 4075550177. */
export const PHONE_RUN = /(?<![\d+])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}(?!\d)/g;

export interface PhoneRewrite {
  /** Dot path of the field, e.g. `finalCta.secondary`, `faq.items.2.a`. */
  path: string;
  /** The old number, as the copy wrote it. */
  from: string;
  /** What it now says: the shipped number as the site shows it (E.164 inside a tel: link). */
  to: string;
}

/** Not walked: the number's own fields (brand.phone IS the shipped number; brand.phoneHref is set
 *  whole below), a customer's review, a sourced town note, and bookkeeping. */
const SKIP_EXACT = new Set(['brand.phone', 'brand.phoneHref']);
const SKIP_UNDER = ['testimonials.items', 'extensions.townNotes', '_meta'];
const skipped = (path: string) => SKIP_EXACT.has(path) || SKIP_UNDER.some((p) => path === p || path.startsWith(`${p}.`));
/** A link or a file, not words: a digit run in it is an id, never a phone to show. */
const NOT_COPY = /^(?:https?:|upload:|mailto:|data:|\/)/i;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * `content` with every quote of an old client number replaced by the shipped one
 * (`content.brand.phone`), and what was replaced. The same object when nothing changed, or when
 * the site ships no readable number.
 */
export function withShippedPhone<T>(content: T, oldPhones: readonly unknown[]): { content: T; replaced: PhoneRewrite[] } {
  const brand = (content as { brand?: { phone?: unknown } } | null)?.brand;
  const shown = str(brand?.phone);
  const shipped = toE164(shown);
  const replaced: PhoneRewrite[] = [];
  if (!shipped) return { content, replaced };
  const old = new Set(
    oldPhones
      .map((p) => toE164(str(p).replace(/^tel:/i, '')))
      .filter((e): e is string => Boolean(e) && e !== shipped),
  );
  if (old.size === 0) return { content, replaced };

  const rewrite = (text: string, path: string): string =>
    text.replace(PHONE_RUN, (run, offset: number) => {
      if (!old.has(toE164(run) ?? '')) return run;
      // Inside a tel: link the number stays dialable: E.164, as brand.phoneHref writes it.
      const to = /tel:$/i.test(text.slice(Math.max(0, offset - 4), offset)) ? shipped : shown;
      replaced.push({ path, from: run, to });
      return to;
    });

  const walk = (v: unknown, path: string): unknown => {
    if (path && skipped(path)) return v;
    if (typeof v === 'string') return NOT_COPY.test(v.trim()) ? v : rewrite(v, path);
    if (Array.isArray(v)) {
      const next = v.map((x, i) => walk(x, path ? `${path}.${i}` : String(i)));
      return next.some((x, i) => x !== v[i]) ? next : v;
    }
    if (v && typeof v === 'object') {
      let changed = false;
      const next: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
        next[k] = walk(x, path ? `${path}.${k}` : k);
        if (next[k] !== x) changed = true;
      }
      return changed ? next : v;
    }
    return v;
  };

  let next = walk(content, '') as T;
  // The call link. The intake's phone field edits brand.phone only, so after an edit the link still
  // dials the intake's number: every call button on the site rings the old line. The export's
  // provisioned overlay corrects it for a receptionist client; nothing did for anyone else.
  const b = (next as { brand?: Record<string, unknown> } | null)?.brand;
  const href = str(b?.phoneHref);
  if (b && old.has(toE164(href.replace(/^tel:/i, '')) ?? '')) {
    replaced.push({ path: 'brand.phoneHref', from: href, to: `tel:${shipped}` });
    next = { ...(next as object), brand: { ...b, phoneHref: `tel:${shipped}` } } as T;
  }
  return { content: replaced.length ? next : content, replaced };
}

/** The export's step line for the rewrites (NEW UI string, 2026-11-18; internal, console only). */
export function shippedPhoneStep(replaced: readonly PhoneRewrite[], shipped: string): string | null {
  if (!replaced.length) return null;
  const olds = [...new Set(replaced.map((r) => toE164(r.from.replace(/^tel:/i, '')) ?? r.from))].map((e) => formatPhoneDisplay(e) || e);
  const paths = [...new Set(replaced.map((r) => r.path))];
  return `The client's old number ${olds.join(', ')} was still in ${paths.length} field${paths.length === 1 ? '' : 's'} (${paths.join(', ')}). ${paths.length === 1 ? 'It now uses' : 'They now use'} ${shipped}, the number this site ships.`;
}
