'use client';
// The Site builds drawer on /clients (Xander, 2026-11-27): the trade mockups, in the same tiles the
// leads board's strip draws (SiteBuildsStrip, without drop targets: there is no DndContext here),
// in a panel that slides over the right side of the roster. The roster underneath doesn't move.
// Open or hidden is this viewer's choice and is remembered per browser.

import { useCallback, useEffect, useState } from 'react';
import { Hammer, X } from '@phosphor-icons/react';
import SiteBuildsStrip from '@/components/leads/SiteBuildsStrip';
import { BOARD } from '@/lib/lead-board-copy';
import type { SiteBuildTileView } from '@/lib/siteBuildView';

const LS_OPEN = 'console:clients:site-builds-open';

/** The drawer's open state, remembered in this browser. Starts closed until storage is read. */
export function useSiteBuildsDrawer() {
  const [open, setOpenState] = useState(false);
  useEffect(() => {
    try { setOpenState(localStorage.getItem(LS_OPEN) === '1'); } catch { /* storage unavailable */ }
  }, []);
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    try { localStorage.setItem(LS_OPEN, next ? '1' : '0'); } catch { /* storage unavailable */ }
  }, []);
  return { open, setOpen };
}

/** The button that opens and hides the drawer. Shows how many mockups hold a lead's build. */
export function SiteBuildsToggle({ tiles, open, onToggle }: { tiles: SiteBuildTileView[]; open: boolean; onToggle: () => void }) {
  if (!tiles.length) return null;
  const held = tiles.filter((t) => t.holder).length;
  return (
    <button
      type="button"
      data-site-builds-toggle=""
      aria-expanded={open}
      aria-controls="site-builds-drawer"
      onClick={onToggle}
      className="btn btn-sm gap-1.5"
      style={open ? { background: 'var(--surface-2)', color: 'var(--fg)', borderColor: 'var(--rule-strong)' } : undefined}
    >
      <Hammer size={13} weight="duotone" /> {BOARD.siteBuilds}
      <span className="mono text-[11px] text-fg3 tabular-nums">{held}/{tiles.length}</span>
    </button>
  );
}

export default function SiteBuildsDrawer({ tiles, open, onClose }: { tiles: SiteBuildTileView[]; open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!tiles.length) return null;
  return (
    <aside
      id="site-builds-drawer"
      data-site-builds-drawer=""
      aria-label={BOARD.siteBuilds}
      aria-hidden={!open}
      // Over the roster, not beside it: the page keeps its own width and layout underneath. Absolute in
      // the roster's own box, so it sits under the console bars rather than over them.
      className="absolute bottom-0 right-0 top-0 z-30 flex w-[300px] max-w-[calc(100vw-32px)] flex-col border-l border-rule transition-transform duration-200 ease-out motion-reduce:transition-none"
      style={{
        background: 'var(--panel)',
        boxShadow: open ? '-18px 0 40px -24px rgba(20,18,12,0.45)' : 'none',
        transform: open ? 'translateX(0)' : 'translateX(100%)',
        visibility: open ? 'visible' : 'hidden',
      }}
    >
      <div className="flex items-start gap-2 border-b border-rule px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[17px] font-bold tracking-[0.02em] text-fg">{BOARD.siteBuilds}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-fg3 hover:text-fg">
          <X size={15} />
        </button>
      </div>
      <div className="no-scrollbar flex-1 overflow-y-auto p-3">
        <SiteBuildsStrip tiles={tiles} dragging={false} overVertical={null} matchVertical={null} droppable={false} layout="stack" bare />
      </div>
    </aside>
  );
}
