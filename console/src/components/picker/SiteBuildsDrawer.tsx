'use client';
// The Mock-up sites drawer on /clients (Xander, 2026-11-27): the trade mockups, in the same tiles the
// leads board's strip draws (SiteBuildsStrip, without drop targets: there is no DndContext here),
// in a panel that slides over the right side of the roster. The roster underneath doesn't move.
//
// Its handle is a tab on the right edge of the page (round two, 2026-11-27), not a button in the
// header: hidden, only the tab shows; open, the tab rides on the drawer's left edge, because it is
// part of the drawer, positioned just outside it. Open or hidden is remembered per browser.

import { useCallback, useEffect, useRef, useState } from 'react';
import { CaretLeft, CaretRight } from '@phosphor-icons/react';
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

export default function SiteBuildsDrawer({
  tiles, open, onToggle,
}: {
  tiles: SiteBuildTileView[];
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) onToggle(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onToggle]);
  // Hidden, the panel's links take no focus and no clicks (the tab, outside the panel, still does).
  useEffect(() => {
    const el = panelRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) el.inert = !open;
  }, [open]);

  if (!tiles.length) return null;
  const held = tiles.filter((t) => t.holder).length;
  return (
    <aside
      id="site-builds-drawer"
      data-site-builds-drawer=""
      data-open={open ? '' : undefined}
      aria-label={BOARD.siteBuilds}
      // Over the roster, not beside it: the page keeps its own width and layout underneath. Absolute
      // in the roster's own box, so it sits under the console bars rather than over them. Hidden, it
      // slides fully off the right edge and only its tab, hanging off its left side, stays in view.
      className="absolute bottom-0 right-0 top-0 z-30 w-[320px] max-w-[calc(100vw-56px)] transition-transform duration-200 ease-out motion-reduce:transition-none"
      style={{ transform: open ? 'translateX(0)' : 'translateX(100%)' }}
    >
      <button
        type="button"
        data-mockup-tab=""
        aria-expanded={open}
        aria-controls="site-builds-panel"
        onClick={() => onToggle(!open)}
        title={open ? 'Hide' : BOARD.siteBuilds}
        className="absolute right-full top-[120px] flex w-9 flex-col items-center gap-2 rounded-l-[10px] border border-r-0 border-rule py-3 text-fg2 transition-colors hover:text-fg"
        style={{ background: 'var(--panel)', boxShadow: '-8px 6px 18px -12px rgba(20,18,12,0.45)' }}
      >
        {open ? <CaretRight size={13} weight="bold" /> : <CaretLeft size={13} weight="bold" />}
        <span className="font-display text-[14px] font-bold tracking-[0.04em] text-fg" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
          {BOARD.siteBuilds}
        </span>
        <span className="mono text-[11px] tabular-nums text-fg3">{held}/{tiles.length}</span>
      </button>

      <div
        ref={panelRef}
        id="site-builds-panel"
        aria-hidden={!open}
        className="flex h-full flex-col border-l border-rule"
        style={{ background: 'var(--panel)', boxShadow: open ? '-18px 0 40px -24px rgba(20,18,12,0.45)' : 'none' }}
      >
        <div className="flex items-center gap-2 border-b border-rule px-4 py-3.5">
          <h2 className="min-w-0 flex-1 font-display text-[19px] font-bold tracking-[0.02em] text-fg">{BOARD.siteBuilds}</h2>
          <span className="mono text-[12px] tabular-nums text-fg3">{held}/{tiles.length}</span>
        </div>
        <div className="no-scrollbar flex-1 overflow-y-auto p-3">
          <SiteBuildsStrip tiles={tiles} dragging={false} overVertical={null} matchVertical={null} droppable={false} layout="stack" bare />
        </div>
      </div>
    </aside>
  );
}
