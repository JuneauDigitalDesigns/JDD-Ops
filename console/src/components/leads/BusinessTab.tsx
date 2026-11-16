'use client';
// The lead card's Business tab (mockup v3.3, Xander 2026-11-14): what the preview is built from.
// Trade chips (the five templates plus "+ Add new"), the website, the towns with a starred main town
// and their own "+ Add new", and the services, each saying where it came from.
//
// Every change goes to PATCH /api/leads as a whole list (lead-sales-data's contract). A scanned
// town or service removed here is also recorded in `scanDismissed`, so a rescan doesn't bring it
// back. The words are in lib/lead-sales-ui-copy.ts and lib/leadSalesCopy.ts.
//
// Social pages (2026-11-16): one row per page, a platform from the list and its link. A new row lives
// only on the card until its link is a link; then the stored list plus that row is saved. A link
// emptied or broken on a saved row puts the saved one back. Only a row's X removes a page.

import { useEffect, useMemo, useState } from 'react';
import { Star, X } from '@phosphor-icons/react';
import { VERTICALS } from '@/lib/verticals';
import { leadFacts } from '@/lib/leadFacts';
import { SALES_FIELD_LABEL } from '@/lib/leadSalesCopy';
import { CARD } from '@/lib/lead-sales-ui-copy';
import { chipsFor, previewVertical, verticalLabel } from '@/lib/lead-preview';
import { LEAD_TRADE_VERTICALS, type LeadSocialPage, type LeadTrade, type QueuedLead } from '@/lib/leadTypes';
import { SOCIAL_PLATFORMS, SOCIAL_PLATFORM_LABEL, SOCIAL_UI, normalizeSocialUrl, type SocialPlatform } from '@/lib/leadSocialPages';

export type SalesPatch = {
  websiteUrl?: string | null;
  mainTown?: string | null;
  serviceTowns?: string[];
  trades?: LeadTrade[];
  services?: string[];
  scanDismissed?: string[];
  scanAllowed?: boolean;
  photos?: string[];
  reviews?: QueuedLead['reviews'];
  /** The site preview's Colors drawer pick (data/palette-presets.ts id). */
  colorPreset?: string;
  /** The card's Google numbers for the cold-call script. A blank is never sent (it would change nothing). */
  googleRating?: number;
  googleReviewCount?: number;
  /** The whole list of social pages: the stored list plus one change, never a draft. */
  socialPages?: LeadSocialPage[];
};

const TRADE_CHIPS = VERTICALS.filter((v) => (LEAD_TRADE_VERTICALS as readonly string[]).includes(v.id));

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function Chip({ on, children, onClick, dashed }: { on?: boolean; dashed?: boolean; children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1 text-xs transition-colors ${dashed ? 'border-dashed' : ''}`}
      style={{
        borderColor: on ? 'var(--accent)' : 'var(--rule)',
        background: on ? 'rgba(31,111,120,0.1)' : 'transparent',
        color: on ? 'var(--accent)' : dashed ? 'var(--fg-3)' : 'var(--fg-2)',
      }}
    >
      {children}
    </button>
  );
}

/** A "+ Add …" chip that opens a box with an Add button. Enter adds; Esc closes. */
function AddBox({ label, placeholder, onAdd }: { label: string; placeholder?: string; onAdd: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const commit = () => {
    const v = draft.replace(/\s+/g, ' ').trim();
    if (v) onAdd(v);
    setDraft('');
  };
  if (!open) return <Chip dashed onClick={() => setOpen(true)}>{label}</Chip>;
  return (
    <span className="flex w-full items-center gap-1.5">
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        value={draft}
        placeholder={placeholder}
        aria-label={placeholder ?? label}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); commit(); }
          // preventDefault is what the card checks; see LeadModal's Esc listener.
          if (e.key === 'Escape') { e.preventDefault(); setOpen(false); setDraft(''); }
        }}
        onBlur={() => { if (!draft.trim()) setOpen(false); }}
        className="h-7 min-w-0 flex-1 rounded-[7px] border border-rule bg-transparent px-2 text-xs"
      />
      <button type="button" className="btn btn-sm" onMouseDown={(e) => e.preventDefault()} onClick={commit}>
        {CARD.add}
      </button>
    </span>
  );
}

const FIELD = 'h-7 rounded-[7px] border border-rule bg-transparent px-2 text-xs';

/** One social page row: platform, link, remove. The link saves on blur or Enter, only when it is a link. */
function SocialRow({
  platform, url, onPlatform, onUrl, onRemove, autoFocus,
}: {
  platform: SocialPlatform;
  url: string;
  onPlatform: (p: SocialPlatform) => void;
  /** Called with a valid, normalized link that differs from `url`. */
  onUrl: (url: string) => void;
  onRemove: () => void;
  autoFocus?: boolean;
}) {
  const [draft, setDraft] = useState(url);
  const [bad, setBad] = useState(false);
  useEffect(() => setDraft(url), [url]);
  const commit = () => {
    const t = draft.trim();
    if (!t) { setDraft(url); setBad(false); return; } // a blank never saves: the stored link comes back
    const v = normalizeSocialUrl(t);
    if (!v) { setBad(true); return; }
    setBad(false);
    if (v !== url) onUrl(v);
  };
  return (
    <div className="flex flex-col gap-1 border-b py-1.5" style={{ borderColor: 'var(--rule-weak)' }}>
      <div className="flex items-center gap-1.5">
        <select
          value={platform}
          onChange={(e) => onPlatform(e.target.value as SocialPlatform)}
          aria-label={SOCIAL_UI.platform}
          className={`${FIELD} w-[38%] shrink-0`}
        >
          {SOCIAL_PLATFORMS.map((p) => <option key={p} value={p}>{SOCIAL_PLATFORM_LABEL[p]}</option>)}
        </select>
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus}
          value={draft}
          placeholder={SOCIAL_UI.url}
          aria-label={SOCIAL_UI.url}
          aria-invalid={bad || undefined}
          onChange={(e) => { setDraft(e.target.value); setBad(false); }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commit(); }
            // preventDefault is what the card checks; see LeadModal's Esc listener.
            if (e.key === 'Escape') { e.preventDefault(); setDraft(url); setBad(false); }
          }}
          className={`${FIELD} min-w-0 flex-1`}
          style={bad ? { borderColor: 'var(--danger)' } : undefined}
        />
        <button type="button" aria-label={SOCIAL_UI.remove} title={SOCIAL_UI.remove} onClick={onRemove} className="text-fg3 hover:text-fg">
          <X size={11} />
        </button>
      </div>
      {bad && <p className="text-2xs" style={{ color: 'var(--danger)' }}>{SOCIAL_UI.badUrl}</p>}
    </div>
  );
}

export default function BusinessTab({ lead, onPatch }: { lead: QueuedLead; onPatch: (p: SalesPatch) => void }) {
  const chips = chipsFor(lead);
  const view = useMemo(() => leadFacts(lead), [lead]);
  const [site, setSite] = useState(lead.websiteUrl ?? '');
  useEffect(() => setSite(lead.websiteUrl ?? ''), [lead.websiteUrl]);

  const dismissed = lead.scanDismissed ?? [];
  const dismiss = (key: string) => (dismissed.some((k) => same(k, key)) ? dismissed : [...dismissed, key]);

  // ── Trades
  const isOn = (id: string) => chips.some((c) => c.kind === 'vertical' && c.id === id);
  function toggleVertical(id: string) {
    const next: LeadTrade[] = isOn(id)
      ? chips.filter((c) => !(c.kind === 'vertical' && c.id === id))
      : [...chips, { kind: 'vertical', id: id as (typeof LEAD_TRADE_VERTICALS)[number] }];
    onPatch({ trades: next });
  }
  function addCustom(label: string) {
    const v = TRADE_CHIPS.find((c) => same(c.label, label));
    if (v) { if (!isOn(v.id)) toggleVertical(v.id); return; }
    if (chips.some((c) => c.kind === 'custom' && same(c.label, label))) return;
    onPatch({ trades: [...chips, { kind: 'custom', label }] });
  }

  // ── Towns: the main town first, then the others. Scanned towns show until the card has its own.
  const main = view.facts.mainTown;
  const others = view.serviceTowns;
  const townValues = others.map((t) => t.value);
  function setTowns(nextMain: string | null, nextOthers: string[], removed?: { value: string; from: 'card' | 'scan' }) {
    const patch: SalesPatch = { mainTown: nextMain, serviceTowns: nextOthers };
    if (removed?.from === 'scan') patch.scanDismissed = dismiss(`town:${removed.value}`);
    onPatch(patch);
  }
  function makeMain(value: string) {
    const rest = townValues.filter((t) => !same(t, value));
    setTowns(value, main ? [main.value, ...rest] : rest);
  }
  function removeTown(value: string, from: 'card' | 'scan', isMain: boolean) {
    if (isMain) {
      const [first, ...rest] = townValues;
      const patch: SalesPatch = { mainTown: first ?? null, serviceTowns: rest };
      if (from === 'scan') patch.scanDismissed = dismiss('fact:mainTown');
      onPatch(patch);
      return;
    }
    setTowns(main?.value ?? null, townValues.filter((t) => !same(t, value)), { value, from });
  }
  function addTown(value: string) {
    if ((main && same(main.value, value)) || townValues.some((t) => same(t, value))) return;
    if (!main) setTowns(value, townValues);
    else setTowns(main.value, [...townValues, value]);
  }

  // ── Services: typed ones, then scanned ones not dismissed.
  const typed = lead.services ?? [];
  function removeService(value: string, from: 'card' | 'scan') {
    if (from === 'card') onPatch({ services: typed.filter((s) => !same(s, value)) });
    else onPatch({ scanDismissed: dismiss(`service:${value}`) });
  }
  function addService(value: string) {
    if (view.services.some((s) => same(s.value, value))) return;
    onPatch({ services: [...typed, value] });
  }

  // ── Social pages: saved rows from the lead, then rows still being typed (never saved until valid).
  const pages = lead.socialPages ?? [];
  const [drafts, setDrafts] = useState<{ key: number; platform: SocialPlatform }[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const savePages = (next: LeadSocialPage[]) => onPatch({ socialPages: next });
  function addDraft() {
    setDrafts((d) => [...d, { key: nextKey, platform: 'facebook' }]);
    setNextKey((k) => k + 1);
  }

  const pill = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-xs';

  return (
    <div className="grid grid-cols-2 gap-x-5">
      <div className="flex flex-col gap-5">
        <section>
          <h3 className="meta mb-2">Trade</h3>
          <div className="flex flex-wrap gap-1.5">
            {TRADE_CHIPS.map((v) => (
              <Chip key={v.id} on={isOn(v.id)} onClick={() => toggleVertical(v.id)}>{v.label}</Chip>
            ))}
            {chips.filter((c): c is { kind: 'custom'; label: string } => c.kind === 'custom').map((c) => (
              <Chip key={`c-${c.label}`} on onClick={() => onPatch({ trades: chips.filter((x) => !(x.kind === 'custom' && same(x.label, c.label))) })}>
                {c.label} <X size={10} aria-hidden="true" />
              </Chip>
            ))}
            <AddBox label={CARD.addNew} placeholder={CARD.tradeName} onAdd={addCustom} />
          </div>
          {chips.length > 0 && <p className="mt-2 text-2xs text-fg3">{CARD.previewsAs(verticalLabel(previewVertical({ trades: chips })))}</p>}
        </section>

        <section>
          <h3 className="meta mb-1.5">{SALES_FIELD_LABEL.websiteUrl}</h3>
          <input
            value={site}
            onChange={(e) => setSite(e.target.value)}
            onBlur={() => { const v = site.trim(); if (v !== (lead.websiteUrl ?? '')) onPatch({ websiteUrl: v || null }); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            className="h-7 w-full rounded-[7px] border border-rule bg-transparent px-2 text-xs"
            aria-label={SALES_FIELD_LABEL.websiteUrl}
          />
        </section>

        <section>
          <h3 className="meta mb-2">{CARD.towns}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {main && (
              <span className={pill} style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
                <Star size={11} weight="fill" aria-hidden="true" /> {main.value}
                <span className="text-2xs opacity-75">{SALES_FIELD_LABEL.mainTown}</span>
                <button type="button" aria-label={`${CARD.towns}: ${main.value}`} onClick={() => removeTown(main.value, main.from, true)} className="opacity-60 hover:opacity-100"><X size={10} /></button>
              </span>
            )}
            {others.map((t) => (
              <span key={t.key} className={pill} style={{ borderColor: 'var(--rule)' }}>
                <button type="button" aria-label={`${SALES_FIELD_LABEL.mainTown}: ${t.value}`} onClick={() => makeMain(t.value)} className="text-fg3 hover:text-[var(--accent)]">
                  <Star size={11} aria-hidden="true" />
                </button>
                {t.value}
                <button type="button" aria-label={`${CARD.towns}: ${t.value}`} onClick={() => removeTown(t.value, t.from, false)} className="opacity-60 hover:opacity-100"><X size={10} /></button>
              </span>
            ))}
            <AddBox label={CARD.addNew} placeholder={CARD.townPlaceholder} onAdd={addTown} />
          </div>
          {others.length > 0 && <p className="mt-2 text-2xs text-fg3">{CARD.starHint}</p>}
        </section>
      </div>

      <div className="flex flex-col gap-5">
        <section>
          <h3 className="meta mb-1">{CARD.services}</h3>
          {view.services.map((s) => (
            <div key={s.key} className="flex items-center gap-2 border-b py-1.5 text-xs" style={{ borderColor: 'var(--rule-weak)' }}>
              <span className="min-w-0 flex-1">{s.value}</span>
              <span className="mono text-[10.5px] text-fg3">{s.from === 'scan' ? CARD.fromScan : CARD.addedByYou}</span>
              <button type="button" aria-label={`${CARD.services}: ${s.value}`} onClick={() => removeService(s.value, s.from)} className="text-fg3 hover:text-fg"><X size={11} /></button>
            </div>
          ))}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AddBox label={CARD.addService} onAdd={addService} />
          </div>
          {view.services.length === 0 && <p className="mt-2 text-2xs text-fg3">{CARD.noServices}</p>}
        </section>

        <section>
          <h3 className="meta mb-1">{SOCIAL_UI.heading}</h3>
          {pages.map((p, i) => (
            <SocialRow
              key={`${i}-${p.url}`}
              platform={p.platform}
              url={p.url}
              onPlatform={(platform) => savePages(pages.map((x, j) => (j === i ? { ...x, platform } : x)))}
              onUrl={(url) => savePages(pages.map((x, j) => (j === i ? { ...x, url } : x)))}
              onRemove={() => savePages(pages.filter((_, j) => j !== i))}
            />
          ))}
          {drafts.map((d) => (
            <SocialRow
              key={`draft-${d.key}`}
              platform={d.platform}
              url=""
              autoFocus
              onPlatform={(platform) => setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, platform } : x)))}
              onUrl={(url) => {
                setDrafts((all) => all.filter((x) => x.key !== d.key));
                savePages([...pages, { platform: d.platform, url }]);
              }}
              onRemove={() => setDrafts((all) => all.filter((x) => x.key !== d.key))}
            />
          ))}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip dashed onClick={addDraft}>{SOCIAL_UI.add}</Chip>
          </div>
        </section>
      </div>
    </div>
  );
}
