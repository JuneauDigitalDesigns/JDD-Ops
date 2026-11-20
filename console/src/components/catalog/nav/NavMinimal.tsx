'use client';
// ─────────────────────────────────────────────────────────────────────────────
// NavMinimal — recomposed 2026-08-19 against design/catalog-v2/SPEC.md.
//
// THE PHONE IS VISIBLE AT EVERY BREAKPOINT. It previously carried
// `hidden ... md:inline-flex`, so the single most important element on a local
// service site did not exist on the device most of its visitors use. Same for the
// CTA. Mobile got a burger and nothing else. See SPEC §4 and §8: nothing essential
// may sit inside a hidden-until-breakpoint wrapper, and desktop may only add room,
// never meaning.
//
// The number collapses to an icon below `md` because 390px cannot hold brand +
// digits + burger — but the ACTION never disappears, and it stays a 48px target.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { List, X, PhoneCall } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { BrandBox } from '@/lib/BrandBox';
import { useNavFit } from '@/lib/navFit';
import { usePageScrollLock } from '@/lib/disclosure';
import { useScrolled } from '@/lib/useScrolled';
import { skinClasses, type SkinId } from '@/lib/skins';
import { EASE, stillFor } from '@/lib/motion';

export const meta = {
  id: 'nav-minimal',
  category: 'nav',
  label: 'Nav / Standard',
  consumes: ['images.nav.logoImage', 'nav', 'hero.cta', 'brand.name', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/BrandBox', '@/lib/navFit', '@/lib/disclosure', 'framer-motion', '@phosphor-icons/react', '@/lib/useScrolled', '@/lib/skins', '@/lib/motion'],
  skins: ['default', 'inverted'],
  /** Structural archetype, from src/lib/archetypes.ts. Unique within the category. */
  archetype: 'sticky-bar',
  /** True if this component owns a SIGNATURE motion moment (a scroll-linked transform, a pin,
   *  a count-up). Decision 26 budgets these per PAGE, not per section: at most two on a page,
   *  enforced by console/test/page-rhythm.test.mjs. Micro-reveals are free and do not count. */
  signature: false,
} as const;

export default function NavMinimal({
  content = CONTENT,
  skin = 'default',
}: {
  content?: SiteContent;
  skin?: SkinId;
}) {
  const reduce = useReducedMotion() ?? false;
  const still = stillFor(skin, reduce);
  const s = skinClasses(skin);
  const { brand, nav, hero } = content;
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled();
  // The bar's groups never overlap: it grows, then collapses step by step (lib/navFit.ts).
  const fit = useNavFit<HTMLElement>();
  // The phone menu holds the page still while open, and scrolls inside itself (lib/disclosure.ts).
  const panelRef = useRef<HTMLElement>(null);
  usePageScrollLock(open, panelRef);

  // On a multi-page site (nav carries route links, not the lone home link) the brand wordmark and
  // CTA can't be `#top`/`#cta` anchors: those sections live on other routes, so they scroll to
  // nothing off their home page. Point the wordmark at home and the CTA at the contact route.
  // A single-page site keeps the anchors (they still scroll within the one page). Derived from
  // `nav` alone — this component ships into client repos and must not import console libs.
  const multiPage = nav.length > 1;
  const homeHref = multiPage ? '/' : '#top';
  const ctaHref = multiPage ? (nav.find((n) => n.href === '/contact')?.href ?? '/') : '#cta';

  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [open]);

  return (
    <header
      ref={fit}
      className={`sticky top-0 z-50 group/bar border-b ${s.rule} ${s.section} backdrop-blur transition-shadow duration-200 ${scrolled ? 'shadow-sm' : ''}`}
    >
      <div className="mx-auto flex w-fit min-w-[min(100%,72rem)] max-w-full items-center justify-between gap-3 px-5 py-3 sm:px-6">
        <a href={homeHref} data-nav-group="brand" className={`flex min-w-0 items-center gap-2.5 md:shrink-0 md:whitespace-nowrap group-data-[fit~=wrap]/bar:shrink group-data-[fit~=wrap]/bar:whitespace-normal font-heading text-lg font-bold ${s.heading}`}>
          <BrandBox content={content} mark="monogram" radius="rounded-md" ring />
          <E p="brand.name">{brand.name}</E>
        </a>

        <nav data-nav-group="links" className="hidden shrink-0 items-center gap-7 md:flex group-data-[fit~=menu]/bar:hidden" aria-label="Main navigation">
          {nav.map((item, i) => (
            <a
              key={item.href}
              href={item.href}
              className={`text-[15px] font-semibold ${s.body} transition-colors hover:text-accent`}
            >
              <E p={`nav.${i}.label`}>{item.label}</E>
            </a>
          ))}
        </nav>

        <div data-nav-group="actions" className="flex shrink-0 items-center gap-2">
          {/* Secondary to the phone, and desktop-only by choice: on mobile it would compete
              with the call button for the same tap, and the call is the conversion. The
              action itself is not lost — the hero carries it. */}
          <a
            href={ctaHref}
            className={`hidden rounded-lg border-2 px-4 py-2.5 text-[15px] font-bold lg:inline-flex ${s.heading} border-current/25 hover:bg-accent hover:text-accentFg hover:border-transparent transition-colors`}
          >
            <E p="hero.cta">{hero.cta}</E>
          </a>

          {/* The number itself, not the word "Call": a visible phone number is a trust
              signal, so the digits show wherever there is room for them. min-h-12 = 48px,
              the tap-target floor that `target-size` audits against. */}
          <a
            href={brand.phoneHref}
            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-accent px-3.5 font-bold text-accentFg transition-[filter] hover:brightness-105 sm:px-4"
          >
            <PhoneCall size={20} weight="fill" aria-hidden="true" />
            <span className="hidden text-[15px] md:inline group-data-[fit~=phone]/bar:hidden">
              <E p="brand.phone">{brand.phone}</E>
            </span>
            {/* Below md the digits are dropped for space, so the link would otherwise have no
                accessible name at all — the icon is aria-hidden. */}
            <span className="sr-only md:hidden group-data-[fit~=phone]/bar:inline">Call {brand.phone}</span>
          </a>

          <button
            type="button"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className={`inline-flex min-h-12 min-w-12 items-center justify-center rounded-lg border ${s.rule} ${s.heading} md:hidden group-data-[fit~=menu]/bar:inline-flex`}
          >
            {open ? <X size={22} /> : <List size={22} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            className={`overflow-hidden border-t ${s.rule} ${s.section} md:hidden group-data-[fit~=menu]/bar:block`}
            initial={still ? false : { height: 0 }}
            animate={{ height: 'auto' }}
            exit={still ? undefined : { height: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
          >
            <nav ref={panelRef} data-lenis-prevent="" className="flex max-h-[calc(100dvh-72px)] flex-col gap-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-2" aria-label="Mobile navigation">
              {nav.map((item, i) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-12 items-center rounded-lg px-3 text-[15px] font-semibold ${s.body} transition-colors hover:text-accent`}
                >
                  <E p={`nav.${i}.label`}>{item.label}</E>
                </a>
              ))}
              <a
                href={ctaHref}
                onClick={() => setOpen(false)}
                className="mt-2 flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-current/25 px-4 text-[15px] font-bold"
              >
                <E p="hero.cta">{hero.cta}</E>
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
