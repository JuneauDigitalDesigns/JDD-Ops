'use client';
// ─────────────────────────────────────────────────────────────────────────────
// FrameRail — the HVAC Full frame template's form rail (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). On a desktop 1280 wide or more the hero's lead form rides down the
// right side of the page, and a small panel under it follows the section being read:
//   hero        the phone and the hero eyebrow (the client's own line)
//   services    "Starting at" with each priced service (only services the client priced)
//   about       the client's own about points (about.pillars)
//   reviews     the rating, "Based on N+ verified reviews" and the link to all reviews
//   area        the first towns and "Not on the list? Call and ask."
//   faq         the phone, large
// A panel with nothing to show falls back to the hero panel. The words are the approved ones already
// used by the templates (Starting at, Based on N+ verified reviews, Not on the list? Call and ask.).
//
// Sections mark themselves with data-frame-panel="<panel>"; the closing section marks
// data-frame-rest, and the rail steps aside as it reaches it, where that section's own form card
// sits ("the rail comes to rest"). A page with its own form (Contact) marks data-frame-norail and
// the rail stays off.
//
// Behaviour is progressive: the server HTML is the hero panel with the rail at its hero position.
// The script only moves the rail up as the page scrolls, swaps the panel and steps it aside. It
// reads the window and document the rail itself lives in, so it works inside the Studio's preview
// iframe too (where the page does not scroll, and it simply stays on the hero panel). Reduced
// motion: no fades.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { Phone } from '@phosphor-icons/react';
import { E } from '@/lib/editable';
import { FormReassurance } from '@/lib/FormReassurance';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { formNote } from '@/lib/formNote';
import { ProfileReviewsLink } from '@/lib/ReviewCardLink';
import { ratingStars } from '@/lib/reviewStars';

/** Words the rail shows, each already approved for the templates. */
export const RAIL_WORDS = {
  startingAt: 'Starting at',
  basedOn: (n: number | string) => `Based on ${n}+ verified reviews`,
  notListed: 'Not on the list? Call and ask.',
} as const;

export type RailPanel = 'hero' | 'services' | 'about' | 'reviews' | 'area' | 'faq';

/** Where the rail sits at the top of the page (inside the hero), and the closest it gets to the top. */
export const RAIL_TOP = 132;
export const RAIL_MIN_TOP = 24;

type RailContent = {
  brand: { phone?: string; phoneHref?: string };
  hero: { eyebrow?: string | null; formLabel?: string | null; cta: string; frictionReducers?: string[] | null };
  services: { items: { t: string; priceFrom?: string | null }[] };
  about: { pillars: { t?: string | null }[] };
  extensions: { reviewBadge?: { rating?: number | string; count?: number | string } | null; serviceArea?: string[] | null };
  _meta?: { selectedPlan?: string | null };
};

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** What each panel would show, from the content alone. A panel with nothing is absent. */
export function railPanels(content: RailContent) {
  const priced = content.services.items
    .map((s, i) => ({ t: str(s.t), price: str(s.priceFrom), i }))
    .filter((s) => s.t && s.price)
    .slice(0, 4);
  const pillars = content.about.pillars.map((p, i) => ({ t: str(p.t), i })).filter((p) => p.t).slice(0, 3);
  const badge = content.extensions.reviewBadge;
  const towns = (content.extensions.serviceArea ?? []).map(str).filter(Boolean).slice(0, 3);
  return {
    services: priced.length ? priced : null,
    about: pillars.length ? pillars : null,
    reviews: badge && badge.rating ? badge : null,
    area: towns.length ? towns : null,
  };
}

/** The panel to show for the section in view: its own when it has content, else the hero's. */
export function panelFor(seen: RailPanel, panels: ReturnType<typeof railPanels>): RailPanel {
  if (seen === 'hero' || seen === 'faq') return seen;
  return panels[seen] ? seen : 'hero';
}

export function FrameRail({ content }: { content: RailContent & { extensions: { profiles?: unknown } } }) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState<RailPanel>('hero');
  const [top, setTop] = useState(RAIL_TOP);
  const [resting, setResting] = useState(false);
  const panels = railPanels(content);
  const panel = panelFor(seen, panels);
  const { brand, hero } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const heading = mode === 'email' ? starterFormHeading(content as never) : str(hero.formLabel);
  const stars = ratingStars(panels.reviews?.rating);

  useEffect(() => {
    const rail = ref.current;
    const doc = rail?.ownerDocument;
    const win = doc?.defaultView;
    if (!rail || !doc || !win) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setTop(Math.max(RAIL_MIN_TOP, RAIL_TOP - win.scrollY));
      // A page that cannot scroll (the Studio's preview) stays on the hero panel.
      if (doc.documentElement.scrollHeight <= win.innerHeight + 2) return;
      const middle = win.innerHeight / 2;
      let next: RailPanel = 'hero';
      doc.querySelectorAll<HTMLElement>('[data-frame-panel]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top <= middle && r.bottom > middle) next = (el.dataset.framePanel as RailPanel) || 'hero';
      });
      setSeen(next);
      const rest = doc.querySelector<HTMLElement>('[data-frame-rest]');
      setResting(Boolean(rest && rest.getBoundingClientRect().top < rail.getBoundingClientRect().bottom + 24));
    };
    const onScroll = () => { if (!frame) frame = win.requestAnimationFrame(update); };
    update();
    win.addEventListener('scroll', onScroll, { passive: true });
    win.addEventListener('resize', onScroll);
    return () => {
      win.removeEventListener('scroll', onScroll);
      win.removeEventListener('resize', onScroll);
      if (frame) win.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <aside
      ref={ref}
      data-frame-rail=""
      aria-hidden={resting || undefined}
      className={`fixed z-40 hidden w-[372px] transition-opacity duration-300 motion-reduce:transition-none xl:block ${resting ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
      style={{ top, right: 'max(48px, calc((100vw - 1280px) / 2 + 48px))' }}
    >
      {/* A page with its own form (Contact) keeps the rail off. */}
      <style>{'html:has([data-frame-norail]) [data-frame-rail]{display:none!important}.frame-fade{animation:frame-fade .3s ease both}@keyframes frame-fade{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion:reduce){.frame-fade{animation:none}}'}</style>
      {/* An empty form heading switches the form off, as on every hero. */}
      {heading && (
      <div className="shadow-brand-3 rounded-[18px] bg-bg p-6 text-ink">
        {heading && (
          <h2 className="font-heading text-[19px] font-bold leading-[1.2] tracking-[-0.01em] text-ink">
            <E p="hero.formLabel">{heading}</E>
          </h2>
        )}
        <p className="mt-1.5 text-[13.5px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
        <LeadForm mode={mode} surface="light" className="mt-3.5" submitLabel={<E p="hero.cta">{hero.cta}</E>} />
        {/* Only on a screen tall enough: the rail is fixed, and with the lines it runs off a 720 high one. */}
        <FormReassurance items={hero.frictionReducers} path="hero.frictionReducers" className="mt-3.5 border-t border-rule pt-3 [@media(max-height:799px)]:hidden" />
      </div>
      )}

      <div className="shadow-brand-2 mt-3 min-h-[104px] rounded-[18px] bg-bg px-[22px] py-5 text-ink" aria-live="polite">
        {panel === 'hero' && (
          <div key="hero" className="frame-fade">
            {brand.phoneHref && (
              <a href={brand.phoneHref} className="flex items-center gap-2 font-heading text-[24px] font-bold tracking-[-0.02em] text-ink">
                <Phone size={20} weight="fill" className="text-accent" aria-hidden="true" />
                <E p="brand.phone">{brand.phone}</E>
              </a>
            )}
            {str(hero.eyebrow) && <p className="mt-1 text-[14px] text-inkSoft"><E p="hero.eyebrow">{hero.eyebrow}</E></p>}
          </div>
        )}
        {panel === 'services' && panels.services && (
          <div key="services" className="frame-fade">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-accent">{RAIL_WORDS.startingAt}</p>
            <ul className="mt-2.5 space-y-1.5 text-[15px]">
              {panels.services.map((s) => (
                <li key={s.i} className="flex justify-between gap-4">
                  <span className="min-w-0 truncate">{s.t}</span>
                  <b className="shrink-0">{s.price}</b>
                </li>
              ))}
            </ul>
          </div>
        )}
        {panel === 'about' && panels.about && (
          <ul key="about" className="frame-fade space-y-2 text-[15px]">
            {panels.about.map((p) => (
              <li key={p.i} className="flex gap-2"><span className="text-accent" aria-hidden="true">✓</span>{p.t}</li>
            ))}
          </ul>
        )}
        {panel === 'reviews' && panels.reviews && (
          <div key="reviews" className="frame-fade">
            <p className="flex items-baseline gap-2">
              <b className="font-heading text-[28px] tracking-[-0.02em]">{panels.reviews.rating}</b>
              {stars && (
                <span className="tracking-[2px] text-[color:var(--star)]" aria-hidden="true">
                  {'★'.repeat(stars.filled)}<span className="opacity-25">{'★'.repeat(stars.empty)}</span>
                </span>
              )}
            </p>
            {panels.reviews.count ? <p className="text-[13.5px] text-inkSoft">{RAIL_WORDS.basedOn(panels.reviews.count)}</p> : null}
            <ProfileReviewsLink extensions={content.extensions} className="text-[14px] text-accent" wrap="mt-2" />
          </div>
        )}
        {panel === 'area' && panels.area && (
          <div key="area" className="frame-fade">
            <p className="flex flex-wrap gap-1.5">
              {panels.area.map((t) => (
                <span key={t} className="rounded-full bg-bgSoft px-3 py-1 text-[13px] font-semibold">{t}</span>
              ))}
            </p>
            <p className="mt-2.5 text-[14px] text-inkSoft">{RAIL_WORDS.notListed}</p>
          </div>
        )}
        {panel === 'faq' && brand.phoneHref && (
          <a key="faq" href={brand.phoneHref} className="frame-fade flex items-center gap-2 font-heading text-[28px] font-bold tracking-[-0.02em] text-ink">
            <Phone size={22} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>
    </aside>
  );
}

