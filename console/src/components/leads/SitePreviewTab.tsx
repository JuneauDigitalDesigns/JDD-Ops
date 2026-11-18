'use client';
// The lead's site preview panel (mockup v3.3, Xander 2026-11-14): their website and its permitted
// scan, the reviews typed in for them, then "Preview their site". It was the sales tool's first tab;
// since 2026-11-18 it lives in the board's Site preview (BoardSitePreview), with the photos for the
// preview's sections above the Preview button.
//
// The scan is the only step that costs anything: it runs only on a click, once per click, and only
// with the owner's-OK tick (POST /api/leads/scan refuses without it). Its failures are shown by
// `code` from lib/leadSalesCopy.ts, the approved set; a scan that reads the site and finds nothing
// is not a failure (S74). Removing a fact records its key in `scanDismissed`, so it stays removed
// across rescans and never carries over; Restore takes the key out again.
//
// Reviews mirror Intake › Reviews in one column (Q7: no Date). Every edit is kept on the lead. A
// review shows in the preview, and carries over, only once complete and ticked.

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, PencilSimple, Plus, Star, Trash, X } from '@phosphor-icons/react';
import { REVIEW_SOURCES, type ReviewSource } from '@jdd/schema';
import { draftMissing, type ReviewDraft } from '@/lib/review-draft';
import { leadFacts, reviewComplete } from '@/lib/leadFacts';
import { SCAN_ERROR_TEXT } from '@/lib/leadSalesCopy';
import { FACT_LABEL, PHOTO_REASON, REVIEW_FORM, TOOL, photoLeftOutLine } from '@/lib/lead-sales-ui-copy';
import { buildLeadPreview } from '@/lib/lead-preview';
import { LEAD_SCAN_FIELDS, type LeadReview, type QueuedLead } from '@/lib/leadTypes';
import { reviewStars } from '@/lib/reviewStars';
import type { ScanErrorCode } from '@/lib/leadScan';
import type { SalesPatch } from './BusinessTab';

const NEEDS_LINK = new Set<string>(['google', 'yelp', 'facebook']);
const VALID_URL = /^https?:\/\/[^\s/]+\.[^\s]+$/i;

/** "riveraheatingair.com" from any URL the lead holds. */
export function siteName(url: string | undefined): string {
  if (!url) return '';
  try {
    return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** The page a fact came from, as its path ("/about"), or "/" for the home page. */
function pagePath(url: string): string {
  try {
    return new URL(url).pathname || '/';
  } catch {
    return url;
  }
}

function when(at: number): string {
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** The URL as B's PATCH accepts it, or '' when it isn't one yet (a half-typed link stays local). */
function linkFor(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  const full = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  return VALID_URL.test(full) ? full : '';
}

function asDraft(r: LeadReview): ReviewDraft {
  return {
    source: r.source ?? '', sourceUrl: r.sourceUrl ?? '', a: r.a ?? '', stars: reviewStars(r) ?? 0, date: '', q: r.q ?? '',
    service: r.service ?? '', town: r.town ?? '', company: '', verbatim: r.verbatim === true, index: null,
  };
}

const newId = () => `rv_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function Stars({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="flex" aria-label={`${n} stars`}>
      {Array.from({ length: n }, (_, i) => <Star key={i} size={11} weight="fill" style={{ color: 'var(--warn)' }} />)}
    </span>
  );
}

const TAG = 'inline-flex h-[18px] items-center rounded-[5px] border px-1.5 text-[10.5px] font-semibold';
const INPUT = 'h-7 w-full rounded-[7px] border bg-[var(--panel)] px-2 text-xs';

/** The draft and the saved review say the same thing (field by field, so key order doesn't matter). */
function sameReview(saved: LeadReview | undefined, draft: LeadReview): boolean {
  if (!saved) return false;
  const keys = ['q', 'a', 'stars', 'source', 'sourceUrl', 'service', 'town', 'date', 'verbatim'] as const;
  return keys.every((k) => (saved[k] ?? '') === (draft[k] ?? ''));
}

export default function SitePreviewTab({
  lead, onPatch, onReplace, onOpenPreview, children,
}: {
  lead: QueuedLead;
  onPatch: (p: SalesPatch) => Promise<void>;
  onReplace: (lead: QueuedLead) => void;
  onOpenPreview: () => void;
  /** More sections above the Preview button: the board's photos for the preview (2026-11-18). */
  children?: React.ReactNode;
}) {
  const [site, setSite] = useState(lead.websiteUrl ?? '');
  useEffect(() => setSite(lead.websiteUrl ?? ''), [lead.websiteUrl]);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [lead.id]);

  const allowed = Boolean(lead.scanAllowedAt);
  const scan = lead.scan;
  const host = siteName(site || lead.websiteUrl);
  const dismissed = useMemo(() => new Set((lead.scanDismissed ?? []).map((k) => k.toLowerCase())), [lead.scanDismissed]);
  const isOut = (key: string) => dismissed.has(key.toLowerCase());
  const setDismissed = (keys: string[]) => onPatch({ scanDismissed: keys });

  async function saveSite(): Promise<boolean> {
    const v = site.trim();
    if (v === (lead.websiteUrl ?? '')) return true;
    await onPatch({ websiteUrl: v || null });
    return true;
  }

  async function runScan() {
    setError(null);
    await saveSite();
    setScanning(true);
    try {
      const res = await fetch('/api/leads/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: lead.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { lead?: QueuedLead; code?: ScanErrorCode; error?: string };
      if (data.lead) onReplace(data.lead);
      if (!res.ok) setError(data.code && SCAN_ERROR_TEXT[data.code] ? SCAN_ERROR_TEXT[data.code] : SCAN_ERROR_TEXT.FETCH);
    } catch {
      setError(SCAN_ERROR_TEXT.FETCH);
    } finally {
      setScanning(false);
    }
  }

  // ── Scan results: each field, then services and towns, with Remove / Restore.
  type Row = { key: string; label: string; value: string; source: string; keys: string[] };
  const rows: Row[] = [];
  const out: Row[] = [];
  if (scan) {
    for (const f of LEAD_SCAN_FIELDS) {
      const fact = scan.facts?.[f];
      if (!fact?.value) continue;
      const key = `fact:${f}`;
      (isOut(key) ? out : rows).push({ key, label: FACT_LABEL[f] ?? f, value: fact.value, source: pagePath(fact.sourceUrl), keys: [key] });
    }
    for (const [kind, list, label] of [['service', scan.services, FACT_LABEL.services], ['town', scan.serviceTowns, FACT_LABEL.towns]] as const) {
      const live = (list ?? []).filter((x) => !isOut(`${kind}:${x.value}`));
      const gone = (list ?? []).filter((x) => isOut(`${kind}:${x.value}`));
      if (live.length) rows.push({ key: kind, label, value: live.map((x) => x.value).join(', '), source: pagePath(live[0].sourceUrl), keys: live.map((x) => `${kind}:${x.value}`) });
      if (gone.length) out.push({ key: `${kind}-out`, label, value: gone.map((x) => x.value).join(', '), source: '', keys: gone.map((x) => `${kind}:${x.value}`) });
    }
  }
  const factCount = scan ? Object.keys(scan.facts ?? {}).length + (scan.services?.length ?? 0) + (scan.serviceTowns?.length ?? 0) : 0;

  // ── Photos
  const photos = lead.photos ?? [];
  const rejected = lead.photosRejected ?? [];
  const unreliable = rejected.some((r) => r.reason === 'site-unreliable');
  const reasonLine = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rejected) {
      if (r.reason === 'site-unreliable') continue;
      const label = PHOTO_REASON[r.reason as keyof typeof PHOTO_REASON] ?? r.reason;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts].map(([l, n]) => `${l} (${n})`).join(', ');
  }, [rejected]);

  // ── Reviews
  const reviews = lead.reviews ?? [];
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<LeadReview>(() => ({ id: newId(), q: '', a: '', stars: 0, source: 'google', verbatim: false }));
  const [linkDraft, setLinkDraft] = useState('');
  const view = useMemo(() => leadFacts(lead), [lead]);
  const services = view.services.map((s) => s.value);
  const towns = [...(view.facts.mainTown ? [view.facts.mainTown.value] : []), ...view.serviceTowns.map((t) => t.value)];

  // A review saves only from Save review, once complete and ticked (Xander, 2026-11-15: ticking the
  // box used to save it, since the form saved as you typed). Typing changes the draft alone.
  function setField(patch: Partial<LeadReview> & { link?: string }) {
    const { link, ...rest } = patch;
    if (link !== undefined) setLinkDraft(link);
    const url = linkFor(link ?? linkDraft);
    setDraft({ ...draft, ...rest, ...(url ? { sourceUrl: url } : { sourceUrl: undefined }) });
  }
  function saveReview() {
    const list = reviews.some((r) => r.id === draft.id) ? reviews.map((r) => (r.id === draft.id ? draft : r)) : [...reviews, draft];
    void onPatch({ reviews: list });
    setEditId(draft.id);
  }
  function startNew() {
    setEditId(null);
    setLinkDraft('');
    setDraft({ id: newId(), q: '', a: '', stars: 0, source: 'google', verbatim: false });
  }
  function edit(r: LeadReview) {
    setEditId(r.id);
    setLinkDraft(r.sourceUrl ?? '');
    setDraft(r);
  }
  function removeReview(id: string) {
    void onPatch({ reviews: reviews.filter((r) => r.id !== id) });
    if (editId === id) startNew();
  }
  useEffect(() => { startNew(); }, [lead.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const missing = draftMissing({ ...asDraft(draft), sourceUrl: linkDraft });
  // The draft is what's saved: Save review has nothing to do, and the line says so.
  const savedNow = sameReview(reviews.find((r) => r.id === draft.id), draft);
  const savedCount = reviews.filter(reviewComplete).length;
  const linkNeeded = NEEDS_LINK.has(draft.source);

  const preview = useMemo(() => buildLeadPreview(lead), [lead]);
  const c = preview.counts;
  const using = [
    c.facts ? TOOL.count(c.facts, 'fact', 'facts') : '',
    c.photos ? TOOL.count(c.photos, 'photo', 'photos') : '',
    c.reviews ? TOOL.count(c.reviews, 'review', 'reviews') : '',
    c.towns ? TOOL.count(c.towns, 'town', 'towns') : '',
    c.services ? TOOL.count(c.services, 'service', 'services') : '',
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      {/* ── Their website ── */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-[13.5px] font-bold">{TOOL.website}</h3>
          <span className={TAG} style={{ borderColor: 'var(--rule)', color: 'var(--fg-3)', background: 'var(--surface)' }}>{TOOL.optional}</span>
        </div>
        <div className="flex gap-1.5">
          <input
            value={site}
            onChange={(e) => setSite(e.target.value)}
            onBlur={() => void saveSite()}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            aria-label={TOOL.website}
            className={INPUT}
            style={{ borderColor: 'var(--rule-strong)' }}
          />
          <button
            type="button"
            onClick={runScan}
            disabled={!allowed || !site.trim() || scanning}
            className="btn btn-sm shrink-0 disabled:opacity-50"
            style={{ background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {scanning ? TOOL.scanningButton : scan ? TOOL.rescan : TOOL.scan}
          </button>
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-[12.5px]" style={{ borderColor: 'rgba(31,111,120,.45)', background: 'rgba(31,111,120,.06)' }}>
          <input type="checkbox" checked={allowed} onChange={(e) => void onPatch({ scanAllowed: e.target.checked })} className="mt-0.5 h-3.5 w-3.5" style={{ accentColor: 'var(--accent)' }} />
          <span>{TOOL.permission}</span>
        </label>
        {!allowed && <p className="text-[11.5px] text-fg3">{TOOL.tickFirst}</p>}
        {scanning && <p className="text-xs text-fg2">{TOOL.scanning(host)}</p>}
        {error && !scanning && (
          <p className="rounded-lg px-2.5 py-2 text-xs" style={{ background: 'var(--danger-glow)', color: '#9c3b1f' }}>{error}</p>
        )}

        {scan && !scanning && (
          <div className="flex flex-col gap-2">
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-fg2">
              <span className={TAG} style={{ borderColor: 'transparent', background: 'var(--ok-glow)', color: '#2b6b43' }}>{TOOL.scannedTag}</span>
              {TOOL.scannedLine(when(scan.at), factCount, photos.length)}
            </p>
            {factCount === 0 && <p className="text-xs text-fg2">{TOOL.noFacts(siteName(scan.url))}</p>}
            {rows.length > 0 && (
              <div className="overflow-hidden rounded-[10px] border border-rule">
                {rows.map((r) => (
                  <div key={r.key} className="grid grid-cols-[78px_1fr_auto] items-start gap-2 border-b px-2.5 py-1.5 text-xs last:border-b-0" style={{ borderColor: 'var(--rule-weak)' }}>
                    <span className="pt-px text-[10.5px] text-fg3">{r.label}</span>
                    <span className="min-w-0">
                      {r.value}
                      <span className="mono block text-[10px]" style={{ color: 'var(--accent)' }}>{r.source}</span>
                    </span>
                    <button type="button" aria-label={`${TOOL.remove}: ${r.label}`} onClick={() => setDismissed([...(lead.scanDismissed ?? []), ...r.keys])} className="p-0.5 text-fg3 hover:text-[var(--danger)]">
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {out.length > 0 && (
              <div className="flex flex-col gap-1 text-[11.5px] text-fg3">
                <span>{TOOL.removed(out.length)}</span>
                {out.map((r) => (
                  <span key={r.key} className="flex items-center gap-2">
                    <span className="min-w-0 truncate">{r.label} {r.value}</span>
                    <button
                      type="button"
                      onClick={() => setDismissed((lead.scanDismissed ?? []).filter((k) => !r.keys.some((x) => x.toLowerCase() === k.toLowerCase())))}
                      className="underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      {TOOL.restore}
                    </button>
                  </span>
                ))}
              </div>
            )}

            {(photos.length > 0 || rejected.length > 0) && (
              <div className="mt-1 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-[13px] font-bold">{TOOL.photos}</h4>
                  {photos.length > 0 && <span className={TAG} style={{ borderColor: 'var(--rule)', color: 'var(--fg-3)', background: 'var(--surface)' }}>{TOOL.kept(photos.length)}</span>}
                </div>
                {photos.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {photos.map((p) => (
                      <div key={p.url} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-rule">
                        {/* Hotlinked from their own site, for the preview; nothing is downloaded here. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={p.alt} referrerPolicy="no-referrer" loading="lazy" className="h-full w-full object-cover" />
                        <span className="mono absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1.5 py-0.5 text-[9.5px] text-white">{pagePath(p.sourcePage)}</span>
                        <button
                          type="button"
                          aria-label={`${TOOL.remove}: ${pagePath(p.sourcePage)}`}
                          onClick={() => void onPatch({ photos: photos.filter((x) => x.url !== p.url).map((x) => x.url) })}
                          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full text-white"
                          style={{ background: 'rgba(20,18,12,.62)' }}
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {unreliable ? (
                  <p className="text-[11.5px] text-fg3">{TOOL.allDropped(siteName(scan.url))}</p>
                ) : reasonLine ? (
                  <p className="text-[11.5px] text-fg3">{photoLeftOutLine(photos.length, rejected.length, reasonLine)}</p>
                ) : null}
                {photos.length > 0 && <p className="text-[11.5px] text-fg3">{TOOL.photosNote}</p>}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Reviews ── */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-[13.5px] font-bold">{TOOL.reviews}</h3>
          {savedCount > 0 && <span className={TAG} style={{ borderColor: 'transparent', background: 'rgba(31,111,120,.1)', color: 'var(--accent)' }}>{TOOL.saved(savedCount)}</span>}
        </div>
        <p className="text-[11.5px] text-fg3">{TOOL.reviewsNote}</p>
        {reviews.filter((r) => r.q.trim()).map((r) => (
          <div key={r.id} className="flex flex-col gap-1 rounded-[10px] border px-2.5 py-2" style={{ borderColor: editId === r.id ? 'var(--accent)' : 'var(--rule)' }}>
            <div className="flex items-center gap-1.5">
              <Stars n={r.stars} />
              <span className={TAG} style={{ borderColor: 'transparent', background: 'rgba(31,111,120,.1)', color: 'var(--accent)' }}>{REVIEW_FORM.sourceLabel[r.source]}</span>
              <span className="ml-auto flex gap-1">
                <button type="button" aria-label={REVIEW_FORM.edit} onClick={() => edit(r)} className="rounded p-0.5 text-fg3 hover:text-fg"><PencilSimple size={12} /></button>
                <button type="button" aria-label={REVIEW_FORM.remove} onClick={() => removeReview(r.id)} className="rounded p-0.5 text-fg3 hover:text-fg"><Trash size={12} /></button>
              </span>
            </div>
            <p className="line-clamp-2 text-xs leading-relaxed text-fg2">{r.q}</p>
            <p className="text-[11px] text-fg3"><b className="text-fg2">{r.a}</b>{r.town ? ` · ${r.town}` : ''}</p>
          </div>
        ))}

        <div className="relative flex flex-col gap-2 rounded-[10px] border border-rule p-2.5" style={{ background: 'var(--surface)' }}>
          {/* A new, empty review: the "+" badge at the form's top right (Xander, 2026-11-15). */}
          <button
            type="button"
            aria-label={REVIEW_FORM.newReview}
            title={REVIEW_FORM.newReview}
            onClick={startNew}
            className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full shadow-sm"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Plus size={12} weight="bold" />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.source}</span>
              <select value={draft.source} onChange={(e) => setField({ source: e.target.value as ReviewSource })} className={INPUT} style={{ borderColor: 'var(--rule-strong)' }}>
                {REVIEW_SOURCES.map((s) => <option key={s} value={s}>{REVIEW_FORM.sourceLabel[s]}</option>)}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.link} {!linkNeeded && <span className="opacity-70">{REVIEW_FORM.optional}</span>}</span>
              <input value={linkDraft} onChange={(e) => setField({ link: e.target.value })} className={INPUT} style={{ borderColor: 'var(--rule-strong)' }} />
            </label>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <label>
              <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.name}</span>
              <input value={draft.a} onChange={(e) => setField({ a: e.target.value })} className={INPUT} style={{ borderColor: 'var(--rule-strong)' }} />
            </label>
            <fieldset>
              <legend className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.stars}</legend>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} star${n === 1 ? '' : 's'}`}
                    aria-pressed={draft.stars === n}
                    // Clicking the current rating clears it: a review with no rating shows no stars.
                    onClick={() => setField({ stars: draft.stars === n ? 0 : n })}
                    className="p-0.5"
                  >
                    <Star size={17} weight="fill" style={{ color: n <= draft.stars ? 'var(--warn)' : 'var(--rule-strong)' }} />
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <label>
            <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.text}</span>
            <textarea
              value={draft.q}
              onChange={(e) => setField({ q: e.target.value })}
              className="min-h-[58px] w-full resize-none rounded-[7px] border bg-[var(--panel)] px-2 py-1.5 text-xs leading-relaxed"
              style={{ borderColor: 'var(--rule-strong)' }}
            />
          </label>
          {/* Always shown: a lead with no services or towns on file still sees both, with None. */}
          <div className="grid grid-cols-2 gap-2">
                <label>
                  <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.service} <span className="opacity-70">{REVIEW_FORM.optional}</span></span>
                  <select value={draft.service ?? ''} disabled={services.length === 0} onChange={(e) => setField({ service: e.target.value || undefined })} className={INPUT} style={{ borderColor: 'var(--rule-strong)' }}>
                    <option value="">{REVIEW_FORM.none}</option>
                    {services.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label>
                  <span className="mb-1 block text-[10.5px] text-fg3">{REVIEW_FORM.town} <span className="opacity-70">{REVIEW_FORM.optional}</span></span>
                  <select value={draft.town ?? ''} disabled={towns.length === 0} onChange={(e) => setField({ town: e.target.value || undefined })} className={INPUT} style={{ borderColor: 'var(--rule-strong)' }}>
                    <option value="">{REVIEW_FORM.none}</option>
                    {towns.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 text-[12.5px]" style={{ borderColor: 'rgba(31,111,120,.45)', background: 'rgba(31,111,120,.06)' }}>
            <input type="checkbox" checked={draft.verbatim} onChange={(e) => setField({ verbatim: e.target.checked })} className="mt-0.5 h-3.5 w-3.5" style={{ accentColor: 'var(--accent)' }} />
            <span>{REVIEW_FORM.tick}</span>
          </label>
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-[11.5px] leading-snug" role="status" style={{ color: missing.length ? 'var(--fg-3)' : 'var(--ok)' }}>
              {missing.length > 0 ? (
                REVIEW_FORM.needs(missing)
              ) : savedNow ? (
                <span className="inline-flex items-center gap-1.5 font-semibold"><CheckCircle size={13} weight="fill" /> {REVIEW_FORM.saved}</span>
              ) : null}
            </p>
            <button
              type="button"
              disabled={missing.length > 0 || savedNow}
              onClick={saveReview}
              className="btn btn-sm btn-primary shrink-0 disabled:opacity-50"
            >
              {REVIEW_FORM.save}
            </button>
          </div>
        </div>
      </section>

      {children}

      {/* ── Preview ── */}
      <div className="sticky -bottom-4 -mx-4 -mb-4 mt-auto flex flex-col gap-1.5 border-t border-rule px-4 py-3" style={{ background: 'var(--panel-2)' }}>
        <button type="button" onClick={onOpenPreview} className="btn btn-primary h-[38px] justify-center text-sm font-semibold">
          {TOOL.preview}
        </button>
        <p className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11.5px] text-fg2">
          <span>{TOOL.using} <b className="font-semibold">{TOOL.usingTemplate(preview.templateLabel)}</b></span>
          {using.map((u) => <span key={u}>{u}</span>)}
        </p>
      </div>
    </div>
  );
}
