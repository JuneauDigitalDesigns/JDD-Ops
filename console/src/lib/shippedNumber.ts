/**
 * The phone number a real client's site ships, decided from the source of truth every export.
 *
 * What happened (_e2e_test_growth, client repo commit b58cb37, 2026-12-10): a Studio export
 * replaced the site's Twilio number, (207) 569-3204, with the placeholder (407) 555-5555, in
 * brand.phone, the call link and six lines of copy. The deploy dialog listed the change and the
 * commit said so, so the repo's working-tree site.ts did not yield the Twilio number to either of
 * them that day. The export's provisioned overlay (jdd-ops/lib/provisioned-fields.js) trusted
 * that snapshot completely:
 *   - a repo whose site.ts is missing or unreadable gives no snapshot, and the Studio's number
 *     ships, whatever it is;
 *   - a repo that holds a placeholder keeps it forever, because the overlay carries the repo's
 *     number onto every later export as if provisioning had put it there.
 * Either way a real client's callers dial a number nobody answers, and nothing reports an error.
 * (On the test client the placeholder is deliberate, Xander 2026-12-22: the e2e test clients keep
 * the numbers they show, and the export leaves them to the overlay as before.)
 *
 * So for a real client the number no longer comes from the repo first:
 *   - with a receptionist: TWILIO_NUMBER in clients/{slug}/.env.local, the number that routes a
 *     caller through /api/voice (CLAUDE.md: the site must advertise the Twilio number);
 *   - web-only: the intake's own number (clients/{slug}/site.ts), the owner's line.
 * When that is missing, the next real number in line is used (the repo's, then the Studio's, and
 * for a receptionist client not yet provisioned, the intake's). A placeholder never counts: a
 * 555 exchange or a 555 area code. If nothing real is left, the site ships no number at all.
 *
 * Pure and dependency-light, so a test can run the real rule.
 */
import { formatPhoneDisplay, toE164 } from '@jdd/schema';
import { PHONE_RUN } from '@/lib/shippedPhone';

export type NumberSource = 'twilio' | 'intake' | 'repo' | 'studio';

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** A US number as E.164, reading a `tel:` link too. Null when it isn't one. */
function usE164(v: unknown): string | null {
  const e = toE164(str(v).replace(/^tel:/i, ''));
  return e && /^\+1\d{10}$/.test(e) ? e : null;
}

/**
 * True for a number that is only ever a placeholder: a 555 area code or a 555 exchange, the range
 * every template, preset and sample uses ((407) 555-5555, (907) 555-0100, (555) 555-0100).
 */
export function isPlaceholderPhone(v: unknown): boolean {
  const e = usE164(v);
  if (!e) return false;
  return e.slice(2, 5) === '555' || e.slice(5, 8) === '555';
}

export interface ShippedNumberInputs {
  /** Whether the client has a receptionist (false for the website plan and the legacy declined shape). */
  receptionist: boolean;
  /** TWILIO_NUMBER from clients/{slug}/.env.local. */
  twilioNumber?: unknown;
  /** brand.phone in the client's single-site intake (clients/{slug}/site.ts). */
  intakePhone?: unknown;
  /** brand.phone in the repo's site.ts as it stood before the export (null when unreadable). */
  repoPhone?: unknown;
  /** brand.phone in the content the Studio posted. */
  studioPhone?: unknown;
}

export interface ShippedNumber {
  /** What brand.phone ships as: "(207) 569-3204", or "" when nothing real is known. */
  phone: string;
  /** What brand.phoneHref ships as: "tel:+12075693204", or "". */
  phoneHref: string;
  /** Where the number came from; null when the site ships none. */
  source: NumberSource | null;
  /** Placeholders that were offered and refused, as the site would have shown them. */
  placeholders: string[];
}

/** The order the sources are asked in. The first real number wins. */
export function sourceOrder(receptionist: boolean): NumberSource[] {
  return receptionist ? ['twilio', 'repo', 'studio', 'intake'] : ['intake', 'repo', 'studio'];
}

export function decideShippedNumber(inputs: ShippedNumberInputs): ShippedNumber {
  const value: Record<NumberSource, unknown> = {
    twilio: inputs.twilioNumber,
    intake: inputs.intakePhone,
    repo: inputs.repoPhone,
    studio: inputs.studioPhone,
  };
  const placeholders: string[] = [];
  for (const source of sourceOrder(inputs.receptionist)) {
    const e = usE164(value[source]);
    if (!e) continue;
    if (isPlaceholderPhone(e)) {
      const shown = formatPhoneDisplay(e);
      if (!placeholders.includes(shown)) placeholders.push(shown);
      continue;
    }
    return { phone: formatPhoneDisplay(e), phoneHref: `tel:${e}`, source, placeholders };
  }
  // The Studio's or the repo's placeholder that wasn't asked (a web-only client's Studio value
  // is asked; a receptionist client's intake is asked): still refused, so the copy rewrite and
  // the step line know about it.
  for (const v of [inputs.repoPhone, inputs.studioPhone]) {
    if (isPlaceholderPhone(v)) {
      const shown = formatPhoneDisplay(usE164(v));
      if (!placeholders.includes(shown)) placeholders.push(shown);
    }
  }
  return { phone: '', phoneHref: '', source: null, placeholders };
}

const LABEL: Record<NumberSource, string> = {
  twilio: "the client's Twilio number in .env.local",
  intake: "the number in the client's site.ts",
  repo: 'the number already on the site',
  studio: "the Studio's number",
};

/**
 * The export's step lines for a decision (NEW UI strings, 2026-12-22; internal, console only).
 * One line when the shipped number differs from what the repo or the Studio held, none when all
 * three agree.
 */
export function shippedNumberSteps(d: ShippedNumber, repoPhone: unknown, studioPhone: unknown): string[] {
  const same = (v: unknown) => usE164(v) === usE164(d.phoneHref);
  const tag = (v: unknown) => (isPlaceholderPhone(v) ? ' (a placeholder)' : '');
  const shown = (v: unknown) => formatPhoneDisplay(usE164(v) ?? str(v)) || str(v);
  if (!d.source) {
    if (!d.placeholders.length) return [];
    const list = d.placeholders.join(', ');
    return [`Not shipping ${list}: ${d.placeholders.length === 1 ? 'it is a placeholder' : 'they are placeholders'}. This site has no real phone number yet, so it ships without one.`];
  }
  if (usE164(repoPhone) && !same(repoPhone)) {
    return [`The site showed ${shown(repoPhone)}${tag(repoPhone)}. This export ships ${d.phone}, ${LABEL[d.source]}.`];
  }
  if (usE164(studioPhone) && !same(studioPhone)) {
    return [`Shipping ${d.phone}, ${LABEL[d.source]}, rather than the Studio's ${shown(studioPhone)}${tag(studioPhone)}.`];
  }
  return [];
}

/** `content` with brand.phone and brand.phoneHref set to the decision. Never mutates `content`. */
export function withShippedNumber<T>(content: T, d: ShippedNumber): T {
  const c = content as { brand?: Record<string, unknown> } | null;
  if (!c || typeof c !== 'object') return content;
  return { ...c, brand: { ...(c.brand ?? {}), phone: d.phone, phoneHref: d.phoneHref } } as T;
}

/** Bookkeeping and a customer's own words: never where a site shows its number. */
const SKIP_UNDER = ['_meta', 'testimonials.items'];

/**
 * Every place the content still shows a placeholder number, as `path: number`. The export's last
 * guard for a real client: brand.phone is decided above and copy quoting an old number is
 * rewritten, so anything here is a placeholder no rule knew to replace.
 */
export function placeholderPhonesIn(content: unknown): string[] {
  const out: string[] = [];
  const walk = (v: unknown, path: string): void => {
    if (SKIP_UNDER.some((p) => path === p || path.startsWith(`${p}.`))) return;
    if (typeof v === 'string') {
      for (const run of v.replace(/tel:/gi, ' ').match(PHONE_RUN) ?? []) {
        if (isPlaceholderPhone(run)) out.push(`${path}: ${run.trim()}`);
      }
      return;
    }
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, path ? `${path}.${i}` : String(i)));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, path ? `${path}.${k}` : k);
    }
  };
  walk(content, '');
  return out;
}

/**
 * The export's whole step for a real client, in one call so the route and the tests run the same
 * code: the decided number on brand.phone and brand.phoneHref, the step lines, and the numbers the
 * copy rewrite (lib/shippedPhone.ts withShippedPhone) must also treat as old: the repo's previous
 * number and every refused placeholder.
 */
export function applyShippedNumber<T>(
  content: T,
  inputs: Omit<ShippedNumberInputs, 'studioPhone'> & { repoPhoneHref?: unknown },
): { content: T; steps: string[]; oldPhones: string[]; decision: ShippedNumber } {
  const studioPhone = (content as { brand?: { phone?: unknown } } | null)?.brand?.phone;
  const decision = decideShippedNumber({ ...inputs, studioPhone });
  return {
    content: withShippedNumber(content, decision),
    steps: shippedNumberSteps(decision, inputs.repoPhone, studioPhone),
    oldPhones: [inputs.repoPhone, inputs.repoPhoneHref, ...decision.placeholders].filter((v): v is string => typeof v === 'string' && v !== ''),
    decision,
  };
}
