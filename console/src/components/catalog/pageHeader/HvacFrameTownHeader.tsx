'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameTownHeader — the header of a town page (/areas/<town>), a town + service page and the
// /areas index, in the HVAC Full frame look (Xander approved the canvas "HVAC Full frame template
// mockup" on 2026-11-28): the town's photo edge to edge and, on the solid block at its lower left,
// the breadcrumb, "{Trade} in {Town}" with the town in accent2, the intro and the phone. What it says,
// and when, is lib/TownPage.tsx's, shared by every trade (approved 2026-11-12, T1 to T5). It mounts the
// form rail (lib/FrameRail.tsx). Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownHeader, type TownHeaderLook } from '@/lib/TownPage';
import { FrameRail } from '@/lib/FrameRail';

export const meta = {
  id: 'hvac-frame-town-header',
  category: 'pageHeader',
  label: 'HVAC Full frame / Town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref', 'hero.formLabel', 'hero.cta', 'hero.formNote', 'hero.eyebrow', 'about.pillars', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/TownPage', '@/lib/FrameRail', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/formNote', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}": the same word as HvacTownHeader's TRADE. */
export const TRADE = 'HVAC';

export default function HvacFrameTownHeader({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string; data?: unknown }) {
  const look: TownHeaderLook = {
    trade: TRADE,
    section: 'relative isolate xl:z-30 flex min-h-[620px] flex-col justify-end bg-inkPanel text-onInk lg:block lg:min-h-[640px]',
    // The page opens on a photo (the nav floats over it), and the rail rides from here.
    overlays: (
      <>
        <span hidden data-frame-top="" />
        <FrameRail content={content} />
      </>
    ),
    inner: 'relative z-[2] mt-[240px] bg-inkPanel px-5 py-10 sm:px-8 lg:absolute lg:bottom-12 lg:left-12 lg:mt-0 lg:max-w-[min(640px,calc(100%-96px))] lg:rounded-[6px] lg:p-11 xl:max-w-[min(640px,calc(100%-516px))]',
    crumbs: 'flex flex-wrap items-center gap-2 text-[13px] font-semibold text-onInkSoft',
    h1: 'font-heading text-[40px] font-bold leading-[1.0] tracking-[-0.03em] text-onInk sm:text-[clamp(44px,4.6vw,68px)]',
    intro: 'mt-4 max-w-[52ch] text-[17px] leading-[1.6] text-onInkSoft',
    phone: 'inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[12px] border-[1.5px] border-[color:color-mix(in_srgb,var(--on-ink)_70%,transparent)] px-6 text-[17px] font-semibold text-onInk transition-colors hover:border-onInk sm:w-auto',
    townTint: 'text-[color:var(--accent-2)]',
  };
  return <TownHeader content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={look} />;
}
