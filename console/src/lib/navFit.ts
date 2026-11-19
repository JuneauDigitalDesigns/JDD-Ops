'use client';
/**
 * The nav bar's three groups never overlap (Xander, 2026-11-19, on car detailing in the Studio:
 * "the business name is now overlapping the home link ... we need to allow the navbar to grow as
 * content is added to it ... each individual section inside the navbar should also have its own
 * padding and spacing").
 *
 * The bar holds three groups: brand (mark and name), links, actions (phone and CTA). From the
 * desktop breakpoint none of them shrinks, the gap between them is fixed, and the bar grows past
 * its usual 1120px, staying centred, as far as the window allows. When even the whole window is
 * too narrow for everything, this hook collapses the bar one step at a time until it fits, so a
 * group gives way rather than slide under its neighbour:
 *
 *   1. "phone"  the phone number shows as the phone icon;
 *   2. "menu"   the links move into the menu button, as on a phone;
 *   3. "wrap"   the name may wrap onto a second line.
 *
 * Each step is a token in the nav's `data-fit`, and each nav reads it through Tailwind's
 * `group-data-[fit~=…]/bar:` variants, so the markup and the server HTML stay the nav's own: with no
 * script, or before it runs, the nav is exactly its breakpoints. It re-measures on every render
 * (a Studio edit), on resize, and when fonts arrive, because each changes the widths.
 *
 * It reads the element's own window (the Studio renders the site in an iframe, and an observer
 * from the console's window never hears about an element in the frame's).
 *
 * KEEP IN STEP: byte-identical in console/src/lib and template/src/lib
 * (console/test/nav-groups-never-overlap.test.mjs).
 */
import { useEffect, useLayoutEffect, useRef } from 'react';

/** The steps, cumulative, in the order the bar gives way. */
export const NAV_FIT_STEPS = ['', 'phone', 'phone menu', 'phone menu wrap'] as const;

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The bar overflows when its groups need more width than it has (they never shrink to make room). */
function overflows(bar: HTMLElement): boolean {
  return bar.scrollWidth > bar.clientWidth;
}

/** Step the nav through NAV_FIT_STEPS until its bar (the nav's first child) fits. */
export function fitNav(nav: HTMLElement): void {
  const bar = nav.firstElementChild as HTMLElement | null;
  if (!bar) return;
  for (const step of NAV_FIT_STEPS) {
    nav.dataset.fit = step;
    if (!overflows(bar)) return;
  }
}

/** Put the returned ref on the nav element; it carries `group/bar` and `data-fit`. */
export function useNavFit<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  // Every render: the Studio re-renders on each edit, and a longer name needs a new fit.
  useIsoLayoutEffect(() => {
    if (ref.current) fitNav(ref.current);
  });

  useEffect(() => {
    const nav = ref.current;
    const win = nav?.ownerDocument.defaultView;
    if (!nav || !win) return;
    const refit = () => fitNav(nav);
    let width = nav.clientWidth;
    const ro = new win.ResizeObserver(() => {
      // Only a change of width can change the fit; a fit step never changes the nav's width.
      if (nav.clientWidth === width) return;
      width = nav.clientWidth;
      refit();
    });
    ro.observe(nav);
    const fonts = nav.ownerDocument.fonts;
    fonts?.ready.then(refit);
    fonts?.addEventListener('loadingdone', refit);
    return () => {
      ro.disconnect();
      fonts?.removeEventListener('loadingdone', refit);
    };
  }, []);

  return ref;
}
