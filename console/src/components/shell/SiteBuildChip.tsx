'use client';
// The trade mockup's Site build chip (Site Build and Promote v3, Mockup A, approved 2026-11-27).
// On a mockup holding a lead, the top bar's readout gains one violet chip naming that lead; a click
// drops down the live link with Copy link, the lead, when the build started, and Clear mockup. It
// adds no bar of its own (Xander: the strip took too much height). Nothing shows at rest or on a
// client: the readout stays inert there.

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useClient } from '@/components/client/ClientProvider';
import { isMockupSlug } from '@/lib/mockups';
import { BOARD } from '@/lib/lead-board-copy';
import { SITE_BUILD } from '@/lib/site-build-copy';
import type { SiteBuildTileView } from '@/lib/siteBuildView';

const VIOLET = '#6a4fa3';

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function SiteBuildChip() {
  const { ctx } = useClient();
  const [tile, setTile] = useState<SiteBuildTileView | null>(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMockupSlug(ctx.slug)) return;
    let on = true;
    fetch('/api/mockups', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { tiles?: SiteBuildTileView[] }) => { if (on) setTile(d.tiles?.find((t) => t.slug === ctx.slug) ?? null); })
      .catch(() => {});
    return () => { on = false; };
  }, [ctx.slug]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const copy = useCallback(async () => {
    if (!tile?.liveHost) return;
    try {
      await navigator.clipboard.writeText(`https://${tile.liveHost}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard refused: the link is on screen to select */ }
  }, [tile?.liveHost]);

  if (!tile?.holder) return null;
  const holder = tile.holder;

  return (
    <div ref={ref} className="relative shrink-0" data-site-build-chip-top="">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[2px] text-[12px] font-bold"
        style={open
          ? { background: VIOLET, color: '#fff', borderColor: VIOLET }
          : { background: 'rgba(106,79,163,0.12)', color: VIOLET, borderColor: 'rgba(106,79,163,0.35)' }}
      >
        {SITE_BUILD.chip(holder.business)}
        <span aria-hidden className="text-[10px]">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div
          className="absolute right-0 top-[calc(100%+8px)] z-[120] flex w-[420px] max-w-[calc(100vw-32px)] flex-col gap-2.5 rounded-[12px] border border-rule p-3.5"
          style={{ background: 'var(--panel)', boxShadow: '0 24px 48px -18px rgba(20,18,12,0.45)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="mono w-16 shrink-0 text-[10.5px] uppercase tracking-[0.12em] text-fg3">{SITE_BUILD.liveLink}</span>
            <span className="mono min-w-0 flex-1 select-all truncate text-[12px] text-fg2">{tile.liveHost ?? ''}</span>
            {tile.liveHost && <button type="button" className="btn btn-xs" onClick={copy}>{copied ? '✓' : SITE_BUILD.copyLink}</button>}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="mono w-16 shrink-0 text-[10.5px] uppercase tracking-[0.12em] text-fg3">{SITE_BUILD.lead}</span>
            <span className="min-w-0 flex-1 truncate text-[13px] text-fg">{holder.business}</span>
            <Link href={`/leads?open=${encodeURIComponent(holder.leadId)}`} className="btn btn-xs">{SITE_BUILD.openLead}</Link>
          </div>
          <div className="flex items-center gap-2.5 border-t border-rule pt-2.5">
            <span className="text-[12px] text-fg3">{SITE_BUILD.started(shortDate(holder.startedAt))}</span>
            <span className="flex-1" />
            <button type="button" className="btn btn-xs" onClick={() => { setOpen(false); setConfirm(true); }}>{SITE_BUILD.clearMockup}</button>
          </div>
        </div>
      )}
      {confirm && <ClearMockupDialog tile={tile} onCancel={() => setConfirm(false)} />}
    </div>
  );
}

/**
 * Clear mockup (Mockup D2 and D3): the site and draft built for the lead go, and the sample site
 * goes back on the live link. While the lead is waiting on payment the dialog only says why it
 * can't (M13), with OK.
 */
function ClearMockupDialog({ tile, onCancel }: { tile: SiteBuildTileView; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = tile.close === 'awaiting-payment';
  const link = tile.liveHost ?? tile.slug;

  async function clear() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/mockups/${encodeURIComponent(tile.slug)}/clear`, { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) {
        window.location.assign(`/c/${tile.slug}/build`);
        return;
      }
      setError(data.error ?? `HTTP ${res.status}`);
    } catch {
      setError("Couldn't reach the console server.");
    }
    setBusy(false);
  }

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center px-4"
      style={{ background: 'rgba(20,18,12,0.42)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-mockup-title"
        className="flex w-full max-w-[370px] flex-col gap-3 rounded-[14px] border border-rule p-[18px]"
        style={{ background: 'var(--panel)', boxShadow: '0 30px 60px -20px rgba(20,18,12,0.5)' }}
      >
        <h2 id="clear-mockup-title" className="font-display text-[21px] font-bold leading-[1.08] text-fg">{SITE_BUILD.clearTitle(tile.label)}</h2>
        <p className="text-[13px] text-fg2">{waiting ? BOARD.mockupWaitingOnPayment : SITE_BUILD.clearBody(tile.holder?.business ?? '', link)}</p>
        {error && <p className="text-[12.5px] font-medium" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {waiting ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={onCancel}>{SITE_BUILD.ok}</button>
          ) : (
            <>
              <button type="button" className="btn btn-sm" style={{ borderColor: 'transparent' }} disabled={busy} onClick={onCancel}>{BOARD.cancel}</button>
              <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={clear}>{SITE_BUILD.clearMockup}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
