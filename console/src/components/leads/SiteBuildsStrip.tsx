'use client';
// The Site builds strip (Leads Board v5, Mockup A and B, approved 2026-11-27): one tile per trade
// mockup, above the board's columns. A tile shows the lead the mockup holds (or Ready) and its live
// link; it opens that mockup's build. While a card is dragged the strip lights up, the tile for the
// card's own trade keeps a faint outline, and the tile under the pointer says which mockup it opens.
// A drop asks first (SiteBuildDialog); nothing moves.
//
// Three layouts, one tile: `slim` is the board's (Xander, 2026-11-27, Live Leads controls mockup A):
// one line per tile, the hint and the live link in tooltips, so the controls above the columns take
// half the height; `row` is the full tile side by side; `stack` is the full tile one per line, for
// the Site builds drawer on /clients.

import Link from 'next/link';
import { useDroppable } from '@dnd-kit/core';
import { BOARD } from '@/lib/lead-board-copy';
import type { SiteBuildTileView } from '@/lib/siteBuildView';
import { MOCKUP_VERTICALS } from '@/lib/mockups';
import Skeleton from '@/components/shell/Skeleton';

export const BUILD_DROP_PREFIX = 'build:';

const DOT = { ready: 'var(--ok)', held: '#6a4fa3', pay: 'var(--warn)' } as const;
const VIOLET = '#6a4fa3';
const VIOLET_GLOW = 'rgba(106,79,163,0.12)';

function Tile({ tile, dragging, over, match, slim = false }: { tile: SiteBuildTileView; dragging: boolean; over: boolean; match: boolean; slim?: boolean }) {
  const { setNodeRef } = useDroppable({ id: `${BUILD_DROP_PREFIX}${tile.vertical}`, disabled: !tile.ready });
  const dot = !tile.holder ? DOT.ready : tile.close === 'awaiting-payment' ? DOT.pay : DOT.held;
  // A mockup not made yet (no folder) shows its trade only: it takes no drop.
  const status = !tile.ready ? '' : !tile.holder ? BOARD.tileReady : tile.holder.business;
  const sub = tile.holder && tile.close === 'awaiting-payment'
    ? BOARD.waitingOnPayment
    : tile.holder && tile.close === 'paid'
      ? BOARD.readyToPromote
      : null;
  const body = slim ? (
    <>
      <span className="h-[7px] w-[7px] shrink-0 rounded-full" style={{ background: dot }} />
      {over ? (
        <span className="min-w-0 truncate rounded-full px-2 py-px text-[11.5px] font-semibold text-white" style={{ background: VIOLET }}>
          {BOARD.buildOnMockup(tile.label)}
        </span>
      ) : (
        <>
          <span className="shrink-0 text-[12px] font-bold" style={{ color: 'var(--accent)' }}>{tile.label}</span>
          <span className={`min-w-0 truncate text-[12px] ${tile.holder ? 'text-fg2' : 'text-fg3'}`}>
            {status}
            {sub && (
              <>
                {' · '}
                <span className="font-semibold" style={{ color: 'var(--warn)' }}>{sub}</span>
              </>
            )}
          </span>
        </>
      )}
    </>
  ) : (
    <>
      <span className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: 'var(--accent)' }}>
        <span className="h-[7px] w-[7px] shrink-0 rounded-full" style={{ background: dot }} />
        <span className="truncate">{tile.label}</span>
      </span>
      {over ? (
        <span className="self-start rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold text-white" style={{ background: VIOLET }}>
          {BOARD.buildOnMockup(tile.label)}
        </span>
      ) : (
        <span className={`truncate text-[12px] ${tile.holder ? 'text-fg2' : 'text-fg3'}`}>{status}</span>
      )}
      {sub ? (
        <span className="truncate text-[11px] font-semibold" style={{ color: 'var(--warn)' }}>{sub}</span>
      ) : tile.liveHost ? (
        <span className="mono truncate text-[10.5px] text-fg3">{tile.liveHost}</span>
      ) : null}
    </>
  );
  const style: React.CSSProperties = {
    background: 'var(--panel)',
    borderColor: over ? VIOLET : match && dragging ? 'rgba(106,79,163,0.5)' : 'var(--rule)',
    boxShadow: over ? `0 0 0 3px ${VIOLET_GLOW}` : undefined,
    opacity: tile.ready ? 1 : 0.5,
  };
  const cls = slim
    ? `flex h-[30px] min-w-0 items-center gap-1.5 rounded-[8px] border px-2.5 ${over ? 'border-[1.5px]' : ''}`
    : `flex min-w-0 flex-col gap-[3px] rounded-[10px] border px-2.5 py-2 ${over ? 'border-[1.5px]' : ''}`;
  // Slim drops the second and third lines: who holds it, when paid or unpaid, and the live link
  // say themselves in the tooltip.
  const title = slim
    ? [tile.holder?.business, tile.liveHost].filter(Boolean).join(' · ') || undefined
    : undefined;
  return (
    <div ref={setNodeRef} data-build-tile={tile.vertical} className="min-w-0" title={title}>
      {tile.holder ? (
        <Link href={`/c/${tile.slug}/build`} className={`${cls} hover:border-[var(--accent)]`} style={style}>
          {body}
        </Link>
      ) : (
        <div className={cls} style={style}>{body}</div>
      )}
    </div>
  );
}

export default function SiteBuildsStrip({
  tiles, dragging, overVertical, matchVertical, droppable = true, layout = 'row', bare = false, loading = false,
}: {
  tiles: SiteBuildTileView[];
  /** A card is being dragged: the strip lights up. */
  dragging: boolean;
  /** The tile under the pointer. */
  overVertical: string | null;
  /** The dragged card's own trade. */
  matchVertical: string | null;
  /** False on /clients, where the strip opens mockups and takes no drops. */
  droppable?: boolean;
  /** `slim`: one line per tile, in one row (the board). `row`: full tiles side by side. `stack`: one per line (the drawer). */
  layout?: 'slim' | 'row' | 'stack';
  /** No dashed frame of its own: the drawer around it is the frame. */
  bare?: boolean;
  /** The tiles haven't answered yet: the slim row holds its place with one placeholder per trade. */
  loading?: boolean;
}) {
  const placeholders = loading && !tiles.length && layout === 'slim';
  if (!tiles.length && !placeholders) return null;
  const live = droppable && dragging;
  if (layout === 'slim') {
    return (
      <section
        data-site-builds=""
        data-layout="slim"
        aria-label={BOARD.siteBuilds}
        className="mb-2.5 flex items-center gap-2.5 rounded-[12px] border-[1.5px] border-dashed py-[5px] pl-3 pr-1.5"
        style={{
          borderColor: live ? VIOLET : 'var(--rule-strong)',
          background: live ? VIOLET_GLOW : 'var(--surface)',
        }}
      >
        <h2 title={BOARD.siteBuildsHint} className="shrink-0 font-display text-[14px] font-bold tracking-[0.02em] text-fg">
          {BOARD.siteBuilds}
        </h2>
        <span className="sr-only">{BOARD.siteBuildsHint}</span>
        <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 xl:grid-cols-6">
          {placeholders && MOCKUP_VERTICALS.map((v) => (
            <div key={v} data-tile-skeleton="" className="flex h-[30px] min-w-0 items-center gap-1.5 rounded-[8px] border border-rule px-2.5" style={{ background: 'var(--panel)' }}>
              <Skeleton w={7} h={7} />
              <Skeleton w="70%" h={9} />
            </div>
          ))}
          {tiles.map((t) => (
            droppable ? (
              <Tile key={t.vertical} tile={t} dragging={dragging} over={overVertical === t.vertical} match={matchVertical === t.vertical} slim />
            ) : (
              <StaticTile key={t.vertical} tile={t} />
            )
          ))}
        </div>
      </section>
    );
  }
  return (
    <section
      data-site-builds=""
      aria-label={BOARD.siteBuilds}
      className={bare ? 'flex flex-col gap-2' : 'mb-3 flex flex-col gap-2 rounded-[14px] border-[1.5px] border-dashed px-3 pb-3 pt-2.5'}
      style={bare ? undefined : {
        borderColor: live ? VIOLET : 'var(--rule-strong)',
        background: live ? VIOLET_GLOW : 'var(--surface)',
      }}
    >
      {!bare && (
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-[17px] font-bold tracking-[0.02em] text-fg">{BOARD.siteBuilds}</h2>
          <span className="text-[12px] text-fg3">{BOARD.siteBuildsHint}</span>
        </div>
      )}
      <div className={layout === 'stack' ? 'flex flex-col gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6'}>
        {tiles.map((t) => (
          droppable ? (
            <Tile key={t.vertical} tile={t} dragging={dragging} over={overVertical === t.vertical} match={matchVertical === t.vertical} />
          ) : (
            <StaticTile key={t.vertical} tile={t} />
          )
        ))}
      </div>
    </section>
  );
}

/** The /clients row: the same tile, without a drop target (no DndContext there). */
function StaticTile({ tile }: { tile: SiteBuildTileView }) {
  const dot = !tile.holder ? DOT.ready : tile.close === 'awaiting-payment' ? DOT.pay : DOT.held;
  const sub = tile.holder && tile.close === 'awaiting-payment' ? BOARD.waitingOnPayment : tile.holder && tile.close === 'paid' ? BOARD.readyToPromote : null;
  return (
    <Link
      href={`/c/${tile.slug}/build`}
      data-build-tile={tile.vertical}
      className="flex min-w-0 flex-col gap-[3px] rounded-[10px] border border-rule px-2.5 py-2 hover:border-[var(--accent)]"
      style={{ background: 'var(--panel)', opacity: tile.ready ? 1 : 0.5 }}
    >
      <span className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: 'var(--accent)' }}>
        <span className="h-[7px] w-[7px] shrink-0 rounded-full" style={{ background: dot }} />
        <span className="truncate">{tile.label}</span>
      </span>
      <span className={`truncate text-[12px] ${tile.holder ? 'text-fg2' : 'text-fg3'}`}>{!tile.ready ? '' : tile.holder ? tile.holder.business : BOARD.tileReady}</span>
      {sub ? (
        <span className="truncate text-[11px] font-semibold" style={{ color: 'var(--warn)' }}>{sub}</span>
      ) : tile.liveHost ? (
        <span className="mono truncate text-[10.5px] text-fg3">{tile.liveHost}</span>
      ) : null}
    </Link>
  );
}
