'use client';
/**
 * The open/close behaviour the vertical navs share for their Services menu and phone menu
 * (Xander 2026-11-10: "Yes, build it", with a real phone menu). Each nav keeps its own markup and
 * styling; this owns only the behaviour, so all five behave the same:
 *   - the button carries aria-expanded / aria-controls; the panel is `hidden` when closed, so its
 *     links are still in the server HTML for crawlers;
 *   - opening from the button moves focus to the panel's first link;
 *   - Escape closes and returns focus to the button;
 *   - focus leaving the menu (tabbing out, clicking elsewhere) closes it;
 *   - `hover: true` also opens on pointer hover, without moving focus (the desktop dropdown);
 *   - `lockScroll: true` (the phone menu) holds the page still while the panel is open, so a swipe
 *     scrolls the menu and never the page underneath (Xander, 2026-11-20, on _e2e_test_starter: the
 *     menu "gets stuck on mobile ... it starts to scroll the page and not the nav bar menu"). The
 *     panel itself carries `overscroll-behavior: contain` and `data-lenis-prevent`, and a height
 *     capped to the visible screen (100dvh), so a long menu scrolls inside itself, top to bottom.
 *
 * KEEP IN STEP: byte-identical in console/src/lib and template/src/lib
 * (console/test/service-pages.test.mjs).
 */
import { useCallback, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';

/**
 * Hold the page still: no scroll from a touch, a wheel or the smooth-scroll library, except inside
 * `allow` (the open menu). Returns the release. The page keeps its place, and a sticky nav stays
 * where it is (a body pinned with position: fixed would carry the nav off screen with it).
 */
export function lockPageScroll(doc: Document, allow: () => Element | null): () => void {
  const win = doc.defaultView;
  const html = doc.documentElement;
  const prev = { overflow: html.style.overflow, overscroll: html.style.overscrollBehavior };
  html.style.overflow = 'hidden';
  html.style.overscrollBehavior = 'none';
  // SmoothScroll (lib/SmoothScroll.tsx) shares its Lenis instance here; stopped, it moves nothing.
  const lenis = (win as unknown as { __jddLenis?: { stop?: () => void; start?: () => void } } | null)?.__jddLenis;
  lenis?.stop?.();
  // iOS scrolls a page with overflow: hidden anyway on a touch drag, so a drag outside the menu is
  // cancelled outright. Inside it, overscroll-behavior: contain stops the hand-off at its ends.
  const outside = (e: Event) => {
    const panel = allow();
    if (!panel || !(e.target instanceof Node) || !panel.contains(e.target)) e.preventDefault();
  };
  doc.addEventListener('touchmove', outside, { passive: false });
  doc.addEventListener('wheel', outside, { passive: false });
  return () => {
    html.style.overflow = prev.overflow;
    html.style.overscrollBehavior = prev.overscroll;
    doc.removeEventListener('touchmove', outside);
    doc.removeEventListener('wheel', outside);
    lenis?.start?.();
  };
}

/** Hold the page still while `active` (lockPageScroll), releasing on close and unmount. */
export function usePageScrollLock(active: boolean, panelRef: { current: Element | null }) {
  useEffect(() => {
    const doc = panelRef.current?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
    if (!active || !doc) return;
    return lockPageScroll(doc, () => panelRef.current);
  }, [active, panelRef]);
}

export function useDisclosure({ hover = false, lockScroll = false }: { hover?: boolean; lockScroll?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [focusFirst, setFocusFirst] = useState(false);
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    setFocusFirst(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (open && focusFirst) panelRef.current?.querySelector<HTMLElement>('a, button')?.focus();
  }, [open, focusFirst]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // The phone menu holds the page still while it is open (released by close, Escape and unmount).
  usePageScrollLock(lockScroll && open, panelRef);

  const button = {
    ref: buttonRef,
    type: 'button' as const,
    'aria-expanded': open,
    'aria-controls': id,
    onClick: () => {
      if (open) return close(true);
      setFocusFirst(true);
      setOpen(true);
    },
  };
  const panel = { ref: panelRef, id, hidden: !open };
  const root = {
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        e.stopPropagation();
        close(true);
      }
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      const next = e.relatedTarget as Node | null;
      if (open && next && !e.currentTarget.contains(next)) close(false);
    },
    ...(hover
      ? {
          onMouseEnter: () => {
            clearTimeout(timer.current);
            setOpen(true);
          },
          onMouseLeave: () => {
            timer.current = setTimeout(() => close(false), 120);
          },
        }
      : {}),
  };
  return { open, close, button, panel, root };
}
