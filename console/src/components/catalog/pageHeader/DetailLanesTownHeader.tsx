'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesTownHeader — the header of a town page (/areas/<town>), a town + service page and the
// /areas index, in the Car detailing Lanes look (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28): the words on the white at left, the town's photo at right running
// to the page's right edge at the header's full height (on a phone it follows the words), nothing
// printed on it. "{Trade} in {Town}" with the town in the accent. What it says, and when, is
// lib/TownPage.tsx's, shared by every trade (approved 2026-11-12, T1 to T5).
//
// lib/TownPage draws the photo as an absolute layer; here it is placed as the header's second column
// instead (the section's child selectors), and the breadcrumb's current page reads as ink on white.
// A town with no job photo of its own has no header photo (never a stand-in), and the words span.
// No form here: the page's only form is its closing band. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownHeader, type TownHeaderLook } from '@/lib/TownPage';

export const meta = {
  id: 'detail-lanes-town-header',
  category: 'pageHeader',
  label: 'Car Detailing Lanes / Town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}": the same word as DetailTownHeader's TRADE. */
export const TRADE = 'Car Detailing';

const LOOK: TownHeaderLook = {
  trade: TRADE,
  section:
    'relative isolate flex flex-col border-b border-rule bg-bg text-ink lg:grid lg:min-h-[560px] lg:grid-cols-2 ' +
    '[&>div.absolute]:relative [&>div.absolute]:order-2 [&>div.absolute]:h-[280px] [&>div.absolute]:bg-bgSoft sm:[&>div.absolute]:h-[360px] ' +
    'lg:[&>div.absolute]:col-start-2 lg:[&>div.absolute]:row-start-1 lg:[&>div.absolute]:h-auto ' +
    // No job photo in this town (lib/townLinks townHeaderPhoto): the words take the whole header.
    'lg:[&>div:only-child]:col-span-2 ' +
    '[&_li[aria-current]]:text-ink [&_ol_a:hover]:text-ink',
  overlays: null,
  inner: 'relative flex flex-col justify-center px-5 py-12 sm:px-8 sm:py-16 lg:col-start-1 lg:row-start-1 lg:py-[88px] lg:pl-[max(48px,calc((100vw-1248px)/2+48px))] lg:pr-16',
  crumbs: 'flex flex-wrap items-center gap-2 text-[14px] font-medium text-inkSoft',
  h1: 'text-balance font-heading text-[38px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[clamp(46px,4.6vw,66px)]',
  intro: 'mt-5 max-w-[50ch] text-[18px] leading-[1.6] text-inkSoft sm:text-[19px]',
  phone: 'inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[4px] bg-accent px-6 text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 sm:w-auto',
  townTint: 'text-[color:var(--accent-text)]',
};

export default function DetailLanesTownHeader({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string; data?: unknown }) {
  return <TownHeader content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
