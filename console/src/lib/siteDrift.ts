// Has clients/{slug}/site.ts changed since this Build draft last agreed with it? No imports: tests
// load it directly, and the export route uses the same functions as the wizard.
//
// What happened (Xander, 2026-11-18): on _e2e_test_starter a sub-agent rewrote site.ts into a
// different business (a detailing company, 11 services, new hero, FAQs, towns). The Build wizard
// opened from .draft.json, whose `imported` was still the old HVAC site and whose edits held
// `services.items = []`, so the new site.ts never appeared, and the next export would have written
// the old content back over it. Nothing on screen said the file had changed.
//
// So a draft carries `siteFingerprint`: the fingerprint of the site.ts it last agreed with (when it
// was started, reloaded, or kept on purpose). A draft from before this field is judged by content:
// its `imported` against today's site.ts. Content, never mtimes: the wizard's own brief saves rewrite
// the file without changing what it says.

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * The site's content, with key order and `_meta` taken out. `_meta` is bookkeeping, not content:
 * `selectedPlan` is stamped at load (withPlan), and `_meta.copyBrief` is written into site.ts by the
 * wizard itself on every brief save (api/build/save-brief), which would otherwise look like an
 * outside change after each keystroke.
 */
export function normalizedSite(site: unknown): string {
  const walk = (v: unknown, top = false): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (!isObj(v)) return v === undefined ? null : v;
    const out: Json = {};
    for (const k of Object.keys(v).sort()) {
      if (top && k === '_meta') continue;
      if (v[k] === undefined) continue;
      out[k] = walk(v[k]);
    }
    return out;
  };
  return JSON.stringify(walk(site ?? null, true));
}

/** A short, stable fingerprint of normalizedSite (cyrb53: no crypto, so it runs in the browser too). */
export function siteFingerprint(site: unknown): string {
  const str = normalizedSite(site);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `s1-${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}

/** The parts of a saved draft this file reads. */
export interface DriftDraft {
  imported?: unknown;
  siteFingerprint?: string | null;
}

/**
 * Does the draft lag today's site.ts?
 *
 * - A draft with `siteFingerprint`: when that differs from today's file.
 * - A draft from before the field: when its `imported` differs from today's file.
 * - No site.ts at all: never.
 *
 * NO EXCUSE FOR A DRAFT THAT MATCHES THE REPO (Xander, 2026-11-18). #195 excused a legacy draft
 * whose `imported` equalled the repo's content, meant for an exported client opened on its repo
 * ("disk wins") and saved as a draft. On _e2e_test_starter that excuse hid the very case it was
 * built for: the onboard.js repo was the old HVAC site, an open tab saved that over the fixed
 * draft, and the draft matched the repo while site.ts had moved on to the detailing rewrite. A
 * draft that matches the repo but not site.ts lags site.ts.
 *
 * Nothing narrower is sound. "Excuse it when site.ts also equals the repo" never fires, because
 * then `imported` equals site.ts and the line above already says no. "When site.ts is older than
 * the repo" reads mtimes, which the wizard's own brief saves bump after every export. So a legacy
 * draft of an exported client sees the banner once (draftOnRepoBaseline words it for that case),
 * and Keep my draft stamps it so it never shows again. Only drafts saved before #195 lack the
 * fingerprint, so that set only shrinks; a missed case is the expensive failure.
 */
export function draftLagsSite(draft: DriftDraft, seed: unknown): boolean {
  if (!seed) return false;
  const current = siteFingerprint(seed);
  if (typeof draft.siteFingerprint === 'string') return draft.siteFingerprint !== current;
  if (!draft.imported) return true;
  return siteFingerprint(draft.imported) !== current;
}

/**
 * Is the draft's site copy the repo's content? Then the banner says so: the draft may be an
 * exported client opened on its repo, whose site file differs from the repo by the export's own
 * changes rather than a rewrite. The banner still shows and the export still refuses: only the
 * operator can tell which it is.
 */
export function draftOnRepoBaseline(draft: DriftDraft, exportedContent: unknown): boolean {
  return Boolean(draft.imported && exportedContent) && siteFingerprint(draft.imported) === siteFingerprint(exportedContent);
}

/**
 * Where two sites differ: dot paths down to the first value that differs. An array is one value
 * (`services.items`), because an edit replaces a list whole. `_meta` is ignored, as above.
 */
export function changedPaths(before: unknown, after: unknown, prefix = ''): string[] {
  if (normalizedSite(before) === normalizedSite(after)) return [];
  if (!isObj(before) || !isObj(after)) return prefix ? [prefix] : [''];
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  const out: string[] = [];
  for (const k of keys) {
    if (!prefix && k === '_meta') continue;
    const path = prefix ? `${prefix}.${k}` : k;
    out.push(...changedPaths(before[k], after[k], path));
  }
  return out;
}

/** Does a layer key (an edit's path, or a generated section) cover a changed path, or sit inside one? */
export function covers(key: string, changed: string): boolean {
  return key === changed || changed.startsWith(`${key}.`) || key.startsWith(`${changed}.`);
}

const isEmptyValue = (v: unknown) => v === '' || (Array.isArray(v) && v.length === 0);

export interface HidingLayer {
  kind: 'edit' | 'generated';
  /** The edit's path, or the generated section's name. */
  key: string;
  /** What the layer holds there. */
  value: unknown;
  /** The site.ts paths it would hide. */
  hides: string[];
  /** The suggested choice: drop an edit that empties a field (an empty list or text), keep the rest. */
  suggested: 'keep' | 'drop';
}

/**
 * The operator's edits and generated sections that would hide a value site.ts changed, if the draft
 * reloaded site.ts underneath them. On _e2e_test_starter that was `services.items = []`, which would
 * have hidden all eleven new services.
 */
export function hidingLayers(o: {
  imported: unknown;
  seed: unknown;
  edits: Record<string, unknown>;
  generated: Record<string, unknown> | null;
}): HidingLayer[] {
  const changed = changedPaths(o.imported ?? {}, o.seed ?? {});
  const out: HidingLayer[] = [];
  for (const [key, value] of Object.entries(o.edits)) {
    const hides = changed.filter((c) => covers(key, c));
    if (hides.length) out.push({ kind: 'edit', key, value, hides, suggested: isEmptyValue(value) ? 'drop' : 'keep' });
  }
  for (const [key, value] of Object.entries(o.generated ?? {})) {
    const hides = changed.filter((c) => covers(key, c));
    if (hides.length) out.push({ kind: 'generated', key, value, hides, suggested: isEmptyValue(value) ? 'drop' : 'keep' });
  }
  return out;
}

/**
 * Reload site.ts under the draft: `imported` becomes today's file, and the layers the operator chose
 * to drop go. Everything else is kept. One state change, so the wizard makes it one undo step.
 */
export function reloadedLayers<G extends Record<string, unknown>>(o: {
  seed: unknown;
  edits: Record<string, unknown>;
  generated: G | null;
  drop: { kind: 'edit' | 'generated'; key: string }[];
}): { imported: unknown; edits: Record<string, unknown>; generated: G | null; siteFingerprint: string } {
  const dropEdit = new Set(o.drop.filter((d) => d.kind === 'edit').map((d) => d.key));
  const dropGen = new Set(o.drop.filter((d) => d.kind === 'generated').map((d) => d.key));
  const edits = Object.fromEntries(Object.entries(o.edits).filter(([k]) => !dropEdit.has(k)));
  let generated: G | null = o.generated;
  if (generated && dropGen.size) {
    const kept = Object.fromEntries(Object.entries(generated).filter(([k]) => !dropGen.has(k)));
    generated = (Object.keys(kept).length ? kept : null) as G | null;
  }
  return { imported: o.seed, edits, generated, siteFingerprint: siteFingerprint(o.seed) };
}

/**
 * The export's refusal when the draft hasn't caught up with site.ts and the operator hasn't chosen.
 * Null when it may go ahead. `sent` is the fingerprint the wizard posts (the site.ts its draft last
 * agreed with); missing means a page from before this check, which can't vouch for itself either.
 */
export function exportDriftRefusal(sent: unknown, currentSite: unknown, slug: string): string | null {
  if (!currentSite) return null;
  if (typeof sent === 'string' && sent === siteFingerprint(currentSite)) return null;
  return SITE_DRIFT_TEXT.exportRefused(slug);
}

/** NEW UI strings (2026-11-18). Internal labels, console only. */
export const SITE_DRIFT_TEXT = {
  banner: 'The site file changed since this draft was started.',
  bannerDetail: (slug: string) => `clients/${slug}/site.ts was rewritten outside the Build wizard, so this draft is showing older content.`,
  bannerDetailRepo: (slug: string) => `This draft shows the client’s repo, and clients/${slug}/site.ts differs from it. If the site file was rewritten since, use it. If the difference is only the export’s own changes, keep the draft.`,
  useUpdated: 'Use the updated site file',
  keepDraft: 'Keep my draft',
  reviewTitle: 'These changes of yours would hide what changed in the site file',
  reviewNone: 'None of your changes hide what changed. Reloading replaces the draft’s copy of the site file.',
  keep: 'Keep',
  drop: 'Drop',
  editLabel: (key: string) => `Your edit: ${key}`,
  generatedLabel: (key: string) => `Generated copy: ${key}`,
  emptyList: 'an empty list',
  emptyText: 'empty text',
  hides: (paths: string[]) => `Hides: ${paths.slice(0, 4).join(', ')}${paths.length > 4 ? ` and ${paths.length - 4} more` : ''}`,
  reload: 'Reload the site file',
  cancel: 'Cancel',
  exportRefused: (slug: string) => `The site file (clients/${slug}/site.ts) changed since this draft was started, and the draft still holds the older copy. Exporting now would write the old content back over it. On the Build page, choose Use the updated site file or Keep my draft, then export again.`,
} as const;
