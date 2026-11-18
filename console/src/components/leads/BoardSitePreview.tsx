'use client';
// The board's Site preview (Xander, 2026-11-18): it left the sales tool for the Live Leads board.
// Every lead on the board on the left; selecting one highlights and checks it. On the right, for
// that lead, what the sales tool's tab offered (scan their site, enter their reviews), the photos
// for each preview section that uses one, and Preview site, which opens /leads/live/{slug} in a
// new tab as before.

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Circle, MagnifyingGlass, X } from '@phosphor-icons/react';
import { BOARD } from '@/lib/lead-board-copy';
import { baseSlug, idSuffix, previewHref } from '@/lib/leadSlug';
import type { QueuedLead } from '@/lib/leadTypes';
import SitePreviewTab from './SitePreviewTab';
import PreviewPhotos from './PreviewPhotos';
import type { SalesPatch } from './BusinessTab';

export default function BoardSitePreview({
  leads, previewSlugs, initialId = null, onPatch, onReplace, onClose,
}: {
  leads: QueuedLead[];
  previewSlugs: Map<string, string>;
  initialId?: string | null;
  onPatch: (id: string, p: SalesPatch) => Promise<void>;
  onReplace: (lead: QueuedLead) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(initialId);
  const [query, setQuery] = useState('');
  const lead = leads.find((l) => l.id === selected) ?? null;
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? leads.filter((l) => `${l.businessName} ${l.name ?? ''} ${l.mainTown ?? ''}`.toLowerCase().includes(q)) : leads;
  }, [leads, query]);

  useEffect(() => {
    // Esc closes it, unless something inside already used the key (it then marks it handled).
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function openPreview() {
    if (!lead) return;
    const slug = previewSlugs.get(lead.id) ?? `${baseSlug(lead.businessName)}-${idSuffix(lead.id)}`;
    window.open(previewHref(slug), '_blank', 'noopener');
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0" style={{ background: 'rgba(20,18,12,0.42)', backdropFilter: 'blur(2px)' }} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={BOARD.sitePreview}
        data-board-site-preview=""
        className="panel relative grid h-[86vh] w-full max-w-[1080px] grid-cols-[300px_minmax(0,1fr)] overflow-hidden"
      >
        {/* ── The leads ── */}
        <div className="flex min-h-0 flex-col border-r border-rule">
          <div className="border-b border-rule px-4 pb-3 pt-4">
            <h2 className="font-display text-xl font-semibold leading-none">{BOARD.sitePreview}</h2>
            <label className="relative mt-3 block">
              <MagnifyingGlass size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={BOARD.sitePreviewSearch}
                aria-label={BOARD.sitePreviewSearch}
                className="h-8 w-full rounded-[8px] border border-rule bg-[var(--panel)] pl-7 pr-2 text-xs"
              />
            </label>
          </div>
          <div role="radiogroup" aria-label={BOARD.sitePreviewPick} className="no-scrollbar flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
            {shown.map((l) => {
              const on = l.id === selected;
              return (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-pick-lead={l.id}
                  onClick={() => setSelected(l.id)}
                  className="flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2 text-left transition-colors"
                  style={{
                    borderColor: on ? 'var(--accent)' : 'transparent',
                    background: on ? 'var(--accent-glow)' : 'transparent',
                  }}
                >
                  {on ? (
                    <CheckCircle size={18} weight="fill" className="shrink-0" style={{ color: 'var(--accent)' }} />
                  ) : (
                    <Circle size={18} className="shrink-0 text-fg3" />
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[13px] font-semibold">{l.businessName}</span>
                    <span className="truncate text-[11.5px] text-fg3">{[l.name, l.mainTown].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── The chosen lead's preview ── */}
        <div className="flex min-h-0 flex-col">
          <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{lead?.businessName ?? BOARD.sitePreviewPick}</span>
            <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 rounded p-1 text-fg3 hover:text-fg">
              <X size={16} />
            </button>
          </div>
          {lead ? (
            <div key={lead.id} className="no-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto p-4">
              <SitePreviewTab lead={lead} onPatch={(p) => onPatch(lead.id, p)} onReplace={onReplace} onOpenPreview={openPreview}>
                <PreviewPhotos lead={lead} onPatch={(p) => onPatch(lead.id, p)} />
              </SitePreviewTab>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <p className="max-w-xs text-center text-xs text-fg3">{BOARD.sitePreviewEmpty}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
