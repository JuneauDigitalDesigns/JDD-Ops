'use client';
// Paging for review sections (Xander, 2026-12-09, per-template plan approved the same day): a
// section shows up to 12 reviews without growing. Each template draws its own controls; this file
// holds what they share:
//
//   usePager(count)        the page index, go/prev/next (wrapping), and left/right arrow keys
//   <PagerRegion>          the labelled region that takes the arrow keys and announces the new set
//   <PagedStack>           every page in ONE grid cell, so the section is as tall as its tallest
//                          page and never jumps; the shown page fades in, the others are hidden
//                          (visibility, so they leave the tab order and the accessibility tree)
//   <PagerArrow>           a previous/next button with its heard words
//   <ReviewAvatar>         the reviewer's initial in a circle, its colour steady per name
//
// Nothing moves by itself. Under reduced motion the change is instant. In the Studio's live
// preview the arrow keys don't page (they move the caret in the text being edited); the buttons do.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/section-caps.test.mjs).
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { useEditing } from '@/lib/editable';
import { PAGER_WORDS, avatarColor, avatarInitial } from '@/lib/sectionCaps';

export type Pager = {
  index: number;
  count: number;
  /** More than one page: draw the controls. */
  many: boolean;
  go: (k: number) => void;
  prev: () => void;
  next: () => void;
};

export function usePager(count: number): Pager {
  const [at, setAt] = useState(0);
  const n = Math.max(count, 1);
  const index = Math.min(at, n - 1);
  const go = (k: number) => setAt(((k % n) + n) % n);
  return { index, count: n, many: n > 1, go, prev: () => go(index - 1), next: () => go(index + 1) };
}

/**
 * The paged area: a labelled region whose left/right arrow keys page, plus a polite live line that
 * says which reviews are showing (`from` to `to` of `of`, 1-based). Draws nothing extra for one page.
 */
export function PagerRegion({
  pager,
  from,
  to,
  of,
  className = '',
  children,
}: {
  pager: Pager;
  from: number;
  to: number;
  of: number;
  className?: string;
  children: ReactNode;
}) {
  const editing = useEditing();
  if (!pager.many) return <div className={className}>{children}</div>;
  const onKeyDown = (e: KeyboardEvent) => {
    if (editing) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); pager.prev(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); pager.next(); }
  };
  return (
    <div role="region" aria-roledescription="carousel" aria-label={PAGER_WORDS.region} onKeyDown={onKeyDown} className={className}>
      {children}
      <p className="sr-only" aria-live="polite" aria-atomic="true">{PAGER_WORDS.heard(from, to, of)}</p>
    </div>
  );
}

/** Every page stacked in one cell; the shown one fades in. `className` styles the stack itself. */
export function PagedStack({ pager, pages, className = '' }: { pager: Pager; pages: ReactNode[]; className?: string }) {
  return (
    <div className={`grid ${className}`}>
      {pages.map((page, k) => {
        const on = k === pager.index;
        return (
          <div
            key={k}
            aria-hidden={on ? undefined : true}
            className={`min-w-0 [grid-area:1/1] transition-[opacity,visibility] duration-500 ease-out motion-reduce:transition-none ${on ? 'visible opacity-100' : 'invisible opacity-0'}`}
          >
            {page}
          </div>
        );
      })}
    </div>
  );
}

/** A previous or next button. The section gives its shape and colours in `className`. */
export function PagerArrow({
  dir,
  onClick,
  className = '',
  icon = 'arrow',
  size = 18,
}: {
  dir: 'prev' | 'next';
  onClick: () => void;
  className?: string;
  icon?: 'arrow' | 'caret';
  size?: number;
}) {
  const Icon = icon === 'caret' ? (dir === 'prev' ? CaretLeft : CaretRight) : dir === 'prev' ? ArrowLeft : ArrowRight;
  return (
    <button
      type="button"
      aria-label={dir === 'prev' ? PAGER_WORDS.previous : PAGER_WORDS.next}
      onClick={onClick}
      className={`grid shrink-0 cursor-pointer place-items-center transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] ${className}`}
    >
      <Icon size={size} weight="bold" aria-hidden="true" />
    </button>
  );
}

/**
 * The reviewer's initial in a circle, Google-style: colour steady per name (lib/sectionCaps.ts).
 * The base is the dark ink panel; the turned accent hue paints over it where the browser supports
 * relative colours (an unsupported colour drops the image, never the panel). Decorative: the name
 * is right beside it.
 */
export function ReviewAvatar({ name, size = 40, className = '' }: { name: unknown; size?: number; className?: string }) {
  const c = avatarColor(name);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 select-none place-items-center rounded-full font-semibold leading-none text-onInk ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.44),
        backgroundColor: 'var(--ink-panel)',
        backgroundImage: `linear-gradient(${c}, ${c})`,
      }}
    >
      {avatarInitial(name)}
    </span>
  );
}
