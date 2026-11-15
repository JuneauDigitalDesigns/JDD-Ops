'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The Needs attention list's scroll area: the list scrolls inside the panel, and a slim rail on
 * the right replaces the browser's scrollbar — a rounded thumb with a small chevron above and
 * below it (approved as drawn, 2026-11-15).
 *
 * The panel itself is untouched, so it reads exactly as the briefing always has, not as an inset
 * window. The rail renders only when the list overflows, and each chevron fades at its end.
 * Colours are theme tokens only. The native scrollbar is hidden but scrolling is native, so the
 * wheel, trackpad, keyboard and touch all behave as anywhere else.
 */

const STEP_PX = 72;
const MIN_THUMB_PX = 28;

export default function AttentionScroll({
  children,
  maxHeightClass = 'max-h-[420px] lg:max-h-[300px]',
}: {
  children: React.ReactNode;
  maxHeightClass?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState<{ top: number; height: number; atTop: boolean; atEnd: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  const sync = useCallback(() => {
    const list = listRef.current;
    const track = trackRef.current;
    if (!list) return;
    const max = list.scrollHeight - list.clientHeight;
    if (max <= 1) {
      setRail(null);
      return;
    }
    const th = track?.clientHeight ?? list.clientHeight - 40;
    const height = Math.max(MIN_THUMB_PX, th * (list.clientHeight / list.scrollHeight));
    setRail({
      top: (th - height) * (list.scrollTop / max),
      height,
      atTop: list.scrollTop <= 0,
      atEnd: list.scrollTop >= max - 1,
    });
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(list);
    for (const child of Array.from(list.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [sync, children]);

  // The track only exists once the rail shows, so measure again after it mounts.
  const shown = rail !== null;
  useEffect(() => {
    if (shown) sync();
  }, [shown, sync]);

  const scrollBy = (dy: number) => listRef.current?.scrollBy({ top: dy, behavior: 'smooth' });

  const onTrackDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || !rail || !listRef.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const above = e.clientY - r.top < rail.top;
    scrollBy((above ? -1 : 1) * listRef.current.clientHeight * 0.85);
  };

  const onThumbDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const list = listRef.current;
    const track = trackRef.current;
    if (!list || !track || !rail) return;
    e.preventDefault();
    const startY = e.clientY;
    const start = list.scrollTop;
    const ratio = (list.scrollHeight - list.clientHeight) / Math.max(1, track.clientHeight - rail.height);
    setDragging(true);
    const move = (ev: MouseEvent) => {
      list.scrollTop = start + (ev.clientY - startY) * ratio;
    };
    const up = () => {
      setDragging(false);
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  };

  return (
    <div className="flex min-w-0 gap-2.5">
      <div
        ref={listRef}
        onScroll={sync}
        className={`min-w-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${maxHeightClass}`}
      >
        {children}
      </div>
      {rail && (
        <div className="flex w-3 shrink-0 flex-col items-center gap-1 py-0.5">
          <RailButton label="Scroll up" disabled={rail.atTop} onClick={() => scrollBy(-STEP_PX)} up />
          <div ref={trackRef} onMouseDown={onTrackDown} className="relative w-full flex-1 cursor-pointer">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--rule-weak)]"
            />
            <div
              onMouseDown={onThumbDown}
              className={`absolute left-1/2 -translate-x-1/2 cursor-grab rounded-full transition-[background-color,width] duration-150 hover:w-[7px] hover:bg-[var(--fg-3)] ${
                dragging ? 'w-[7px] bg-[var(--fg-3)]' : 'w-1.5 bg-[var(--rule-strong)]'
              }`}
              style={{ top: rail.top, height: rail.height }}
            />
          </div>
          <RailButton label="Scroll down" disabled={rail.atEnd} onClick={() => scrollBy(STEP_PX)} />
        </div>
      )}
    </div>
  );
}

/** H11 / H12: the label is also the hover text. */
function RailButton({
  label,
  disabled,
  onClick,
  up,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  up?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-3.5 w-4 place-items-center rounded text-fg3 transition-[color,opacity] hover:text-[var(--accent-2)] disabled:cursor-default disabled:opacity-30 disabled:hover:text-fg3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-2)]"
    >
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
        <path
          d={up ? 'M2 6.5 5 3.5 8 6.5' : 'M2 3.5 5 6.5 8 3.5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
