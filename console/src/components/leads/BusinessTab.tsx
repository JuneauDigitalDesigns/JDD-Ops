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

import { useEffect, useMemo, useRef, useState } from 'react';
import CopyButton from './CopyButton';
import { COPY_UI, townCopy, tradeCopy } from '@/lib/leadCopy';
import { DotsSixVertical, Star, X } from '@phosphor-icons/react';
import { VERTICALS } from '@/lib/verticals';
import { leadFacts } from '@/lib/leadFacts';
import { SALES_FIELD_LABEL } from '@/lib/leadSalesCopy';
import { CARD } from '@/lib/lead-sales-ui-copy';
import { chipsFor, previewVertical, verticalLabel } from '@/lib/leadTrades';
import { LEAD_TRADE_VERTICALS, type LeadSocialPage, type LeadTrade, type QueuedLead } from '@/lib/leadTypes';
import { SOCIAL_PLATFORMS, SOCIAL_PLATFORM_LABEL, SOCIAL_UI, movedPages, normalizeSocialUrl, type SocialPlatform } from '@/lib/leadSocialPages';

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
  /** Cold email notes (2026-11-28): '' clears one. */
  websiteObservations?: string;
  personalNote?: string;
};

const TRADE_CHIPS = VERTICALS.filter((v) => (LEAD_TRADE_VERTICALS as readonly string[]).includes(v.id));

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * A trade that is on, with its copy button just after it (2026-11-18, lib/leadCopy.ts). The chip
 * stays the toggle (or the remove, for a typed-in trade); the copy is a button of its own beside it,
 * so a click on one never does the other.
 */
function CopyableChip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <span data-copy-chip="" className="inline-flex items-center gap-1">
      {children}
      <CopyButton text={tradeCopy(label)} label={COPY_UI.value(tradeCopy(label))} />
    </span>
  );
}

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

/**
 * One service (2026-11-18: editable after it's been added). The name is a button that opens it for
 * editing; Enter or leaving saves, Esc puts it back. A blank or unchanged name saves nothing.
 */
function ServiceRow({ value, from, onRename, onRemove }: { value: string; from: 'card' | 'scan'; onRename: (v: string) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => { if (!editing) setDraft(value); }, [value, editing]);
  const commit = () => {
    const v = draft.replace(/\s+/g, ' ').trim();
    setEditing(false);
    if (v && v !== value) onRename(v);
    else setDraft(value);
  };
  return (
    <div data-service-row="" className="flex items-center gap-2 border-b py-1.5 text-xs" style={{ borderColor: 'var(--rule-weak)' }}>
      {editing ? (
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          value={draft}
          aria-label={CARD.editService}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commit(); }
            // preventDefault is what the card checks; see LeadModal's Esc listener.
            if (e.key === 'Escape') { e.preventDefault(); setEditing(false); setDraft(value); }
          }}
          className="h-6 min-w-0 flex-1 rounded-[6px] border border-rule bg-transparent px-1.5 text-xs"
        />
      ) : (
        <button type="button" title={CARD.editService} onClick={() => setEditing(true)} className="min-w-0 flex-1 cursor-text text-left hover:opacity-70">
          {value}
        </button>
      )}
      <span className="mono text-[10.5px] text-fg3">{from === 'scan' ? CARD.fromScan : CARD.addedByYou}</span>
      <button type="button" aria-label={`${CARD.services}: ${value}`} onClick={onRemove} className="text-fg3 hover:text-fg"><X size={11} /></button>
    </div>
  );
}

/** One social page row: platform, link, remove. The link saves on blur or Enter, only when it is a link. */
function SocialRow({
  platform, url, onPlatform, onUrl, onRemove, autoFocus, handle,
}: {
  platform: SocialPlatform;
  url: string;
  onPlatform: (p: SocialPlatform) => void;
  /** Called with a valid, normalized link that differs from `url`. */
  onUrl: (url: string) => void;
  onRemove: () => void;
  autoFocus?: boolean;
  /** A saved row's reorder handle (2026-11-18); a row still being typed has none. */
  handle?: React.ReactNode;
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
        {handle}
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
  /**
   * Edit a service after it's been added (2026-11-18). A typed one is renamed where it stands; a
   * scanned one is put aside, as a removal is, and the edited name is kept as typed.
   */
  function renameService(old: string, from: 'card' | 'scan', next: string) {
    if (view.services.some((s) => same(s.value, next) && !same(s.value, old))) return;
    if (from === 'card') onPatch({ services: typed.map((s) => (same(s, old) ? next : s)) });
    else onPatch({ scanDismissed: dismiss(`service:${old}`), services: [...typed, next] });
  }

  // ── Social pages: saved rows from the lead, then rows still being typed (never saved until valid).
  const pages = lead.socialPages ?? [];
  const [drafts, setDrafts] = useState<{ key: number; platform: SocialPlatform }[]>([]);
  const [nextKey, setNextKey] = useState(1);
  const savePages = (next: LeadSocialPage[]) => onPatch({ socialPages: next });
  /**
   * Reorder (2026-11-18): drag a row by its handle, or focus the handle and press Up or Down. The
   * focus follows the moved row, so a page can be walked to any place by keyboard.
   */
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const focusHandle = useRef<number | null>(null);
  const handles = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (focusHandle.current === null) return;
    handles.current[focusHandle.current]?.focus();
    focusHandle.current = null;
  });
  function movePage(from: number, to: number) {
    if (to < 0 || to >= pages.length || from === to) return;
    focusHandle.current = to;
    savePages(movedPages(pages, from, to));
  }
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
            {TRADE_CHIPS.map((v) => {
              const chip = <Chip key={v.id} on={isOn(v.id)} onClick={() => toggleVertical(v.id)}>{v.label}</Chip>;
              return isOn(v.id) ? <CopyableChip key={v.id} label={v.label}>{chip}</CopyableChip> : chip;
            })}
            {chips.filter((c): c is { kind: 'custom'; label: string } => c.kind === 'custom').map((c) => (
              <CopyableChip key={`c-${c.label}`} label={c.label}>
                <Chip on onClick={() => onPatch({ trades: chips.filter((x) => !(x.kind === 'custom' && same(x.label, c.label))) })}>
                  {c.label} <X size={10} aria-hidden="true" />
                </Chip>
              </CopyableChip>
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
                <CopyButton text={townCopy(main.value)} label={COPY_UI.value(townCopy(main.value))} />
                <button type="button" aria-label={`${CARD.towns}: ${main.value}`} onClick={() => removeTown(main.value, main.from, true)} className="opacity-60 hover:opacity-100"><X size={10} /></button>
              </span>
            )}
            {others.map((t) => (
              <span key={t.key} className={pill} style={{ borderColor: 'var(--rule)' }}>
                <button type="button" aria-label={`${SALES_FIELD_LABEL.mainTown}: ${t.value}`} onClick={() => makeMain(t.value)} className="text-fg3 hover:text-[var(--accent)]">
                  <Star size={11} aria-hidden="true" />
                </button>
                {t.value}
                <CopyButton text={townCopy(t.value)} label={COPY_UI.value(townCopy(t.value))} />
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
            <ServiceRow
              key={s.key}
              value={s.value}
              from={s.from}
              onRename={(v) => renameService(s.value, s.from, v)}
              onRemove={() => removeService(s.value, s.from)}
            />
          ))}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <AddBox label={CARD.addService} onAdd={addService} />
          </div>
          {view.services.length === 0 && <p className="mt-2 text-2xs text-fg3">{CARD.noServices}</p>}
        </section>

        <section>
          <h3 className="meta mb-1">{SOCIAL_UI.heading}</h3>
          {pages.map((p, i) => (
            <div
              // Keyed by the page, not its place: a move doesn't remount the row.
              key={`${p.platform}|${p.url}`}
              data-social-row=""
              onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setDragOver(i); } }}
              onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) movePage(dragFrom, i); setDragFrom(null); setDragOver(null); }}
              style={{
                opacity: dragFrom === i ? 0.45 : 1,
                boxShadow: dragOver === i && dragFrom !== null && dragFrom !== i ? `inset 0 ${dragFrom < i ? -2 : 2}px 0 var(--accent)` : undefined,
              }}
            >
              <SocialRow
                platform={p.platform}
                url={p.url}
                onPlatform={(platform) => savePages(pages.map((x, j) => (j === i ? { ...x, platform } : x)))}
                onUrl={(url) => savePages(pages.map((x, j) => (j === i ? { ...x, url } : x)))}
                onRemove={() => savePages(pages.filter((_, j) => j !== i))}
                handle={pages.length > 1 ? (
                  <button
                    type="button"
                    ref={(el) => { handles.current[i] = el; }}
                    draggable
                    onDragStart={(e) => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
                    onDragEnd={() => { setDragFrom(null); setDragOver(null); }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp') { e.preventDefault(); movePage(i, i - 1); }
                      if (e.key === 'ArrowDown') { e.preventDefault(); movePage(i, i + 1); }
                    }}
                    aria-label={SOCIAL_UI.move(SOCIAL_PLATFORM_LABEL[p.platform])}
                    title={SOCIAL_UI.moveHint}
                    className="grid h-7 w-5 shrink-0 cursor-grab place-items-center rounded text-fg3 hover:text-fg active:cursor-grabbing"
                  >
                    <DotsSixVertical size={14} weight="bold" />
                  </button>
                ) : undefined}
              />
            </div>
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

      <ColdEmailNotes lead={lead} onPatch={onPatch} />
    </div>
  );
}

/**
 * For cold emails (2026-11-28): two notes typed while building the card, which fill the blanks Xander's
 * templates leave for him. Saved on blur, like the website field. Typing one at send time saves it here too.
 */
function ColdEmailNotes({ lead, onPatch }: { lead: QueuedLead; onPatch: (p: SalesPatch) => void }) {
  const [obs, setObs] = useState(lead.websiteObservations ?? '');
  const [ps, setPs] = useState(lead.personalNote ?? '');
  useEffect(() => setObs(lead.websiteObservations ?? ''), [lead.websiteObservations]);
  useEffect(() => setPs(lead.personalNote ?? ''), [lead.personalNote]);
  const box = 'min-h-[76px] w-full rounded-[7px] border border-rule bg-transparent px-2 py-1.5 text-xs leading-relaxed';
  return (
    <section data-cold-notes="" className="col-span-2 mt-5 border-t border-rule pt-4">
      <h3 className="meta mb-1">For cold emails</h3>
      <p className="mb-3 text-2xs text-fg3">They fill the blanks in your cold email templates. Typing one in while sending saves it here too.</p>
      <div className="grid grid-cols-2 gap-x-5">
        <label className="flex flex-col gap-1.5">
          <span className="text-2xs text-fg2">Website observations <span className="text-fg3">· used by “A few ideas for … website”</span></span>
          <textarea
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            onBlur={() => { const v = obs.trim(); if (v !== (lead.websiteObservations ?? '')) onPatch({ websiteObservations: v }); }}
            placeholder="What you noticed on their website"
            className={box}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-2xs text-fg2">Something personal (P.S.) <span className="text-fg3">· used by every P.S. line</span></span>
          <textarea
            value={ps}
            onChange={(e) => setPs(e.target.value)}
            onBlur={() => { const v = ps.trim(); if (v !== (lead.personalNote ?? '')) onPatch({ personalNote: v }); }}
            placeholder="Something about their business, recent work, or a service"
            className={box}
          />
        </label>
      </div>
    </section>
  );
}
