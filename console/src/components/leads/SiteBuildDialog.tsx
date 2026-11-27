'use client';
// After a drop on a Site builds tile (Leads Board v5, Mockup C, approved 2026-11-27): one question,
// in four versions. C1 a free mockup; C2 the tile isn't the card's trade; C3 the mockup holds another
// lead (Clear and start); C4 that lead is waiting on payment (no clear). Open mockup fills the mockup
// from the card and opens its build with a full page load, so nothing of an earlier build stays in
// memory (plan §6). Nothing on the board moves.

import { useEffect, useRef, useState } from 'react';
import { BOARD } from '@/lib/lead-board-copy';
import type { SiteBuildTileView } from '@/lib/siteBuildView';

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export default function SiteBuildDialog({
  leadId, business, leadTrade, tile, onCancel,
}: {
  leadId: string;
  business: string;
  /** The card's own trade label, when it has a template chip. */
  leadTrade: { id: string; label: string } | null;
  tile: SiteBuildTileView;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const heldByOther = Boolean(tile.holder && tile.holder.leadId !== leadId);
  const waiting = heldByOther && tile.close === 'awaiting-payment';

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || busy) return;
      e.preventDefault();
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, busy]);

  const openBuild = () => window.location.assign(`/c/${tile.slug}/build`);

  async function start(clear: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${encodeURIComponent(leadId)}/site-build`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ vertical: tile.vertical, clear }),
      });
      const data = (await res.json().catch(() => ({}))) as { href?: string; error?: string; holder?: { business?: string } };
      if (res.ok && data.href) {
        window.location.assign(data.href);
        return;
      }
      // Another lead took the mockup since the board loaded: say whose it is now.
      setError(data.error ?? (data.holder?.business ? BOARD.mockupHolds(tile.label, data.holder.business) : `HTTP ${res.status}`));
    } catch {
      setError("Couldn't reach the console server.");
    }
    setBusy(false);
  }

  const title = heldByOther ? BOARD.mockupHolds(tile.label, tile.holder!.business) : BOARD.askBuild(business, tile.label);
  const body = heldByOther
    ? waiting ? BOARD.mockupWaitingOnPayment : BOARD.mockupHeldSince(shortDate(tile.holder!.startedAt))
    : leadTrade && leadTrade.id !== tile.vertical ? BOARD.itsTradeIs(leadTrade.label) : null;

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center px-4"
      style={{ background: 'rgba(20,18,12,0.42)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-build-title"
        data-site-build-dialog=""
        className="flex w-full max-w-[370px] flex-col gap-3 rounded-[14px] border border-rule p-[18px]"
        style={{ background: 'var(--panel)', boxShadow: '0 30px 60px -20px rgba(20,18,12,0.5)' }}
      >
        <h2 id="site-build-title" className="font-display text-[21px] font-bold leading-[1.08] text-fg">{title}</h2>
        {body && <p className="text-[13px] text-fg2">{body}</p>}
        {error && <p className="text-[12.5px] font-medium" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-sm" style={{ borderColor: 'transparent' }}>
            {BOARD.cancel}
          </button>
          {heldByOther ? (
            <>
              <button
                ref={waiting ? primaryRef : undefined}
                type="button"
                onClick={openBuild}
                disabled={busy}
                className={`btn btn-sm ${waiting ? 'btn-primary' : ''}`}
              >
                {BOARD.openMockup}
              </button>
              {!waiting && (
                <button ref={primaryRef} type="button" onClick={() => start(true)} disabled={busy} className="btn btn-sm btn-primary">
                  {BOARD.clearAndStart}
                </button>
              )}
            </>
          ) : (
            <button ref={primaryRef} type="button" onClick={() => start(false)} disabled={busy} className="btn btn-sm btn-primary">
              {BOARD.openMockup}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
