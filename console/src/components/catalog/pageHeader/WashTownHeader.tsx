'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashTownHeader — the header of a town page (/areas/<town>), a town + service page
// (/areas/<town>/<service>) and the /areas index, in the approved pressure washing look (Xander
// 2026-11-18). What it says, and when, is lib/TownPage.tsx's, shared by every trade (approved
// 2026-11-12, T1 to T5):
//   town page:  "Home › Areas › {Town}", H1 "{Trade} in {Town}", the generated intro, the phone
//   spoke:      "Home › Areas › {Town} › {Service}", H1 "{Service} in {Town}", the intro, the phone
//   /areas:     "Home › Areas", H1 "Areas we serve"
// wirePages and the Studio pass `townSlug` (and a spoke's `serviceSlug`); a page the site doesn't
// have renders nothing. No form here: the page's only form is its closing call to action.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownHeader, type TownHeaderLook } from '@/lib/TownPage';

export const meta = {
  id: 'wash-town-header',
  category: 'pageHeader',
  label: 'Pressure Washing / Town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}" (W45, approved 2026-11-18). The console's TRADE_LABELS (town-pages.test.mjs). */
export const TRADE = 'Pressure Washing';

const LOOK: TownHeaderLook = {
  trade: TRADE,
  section: 'relative isolate overflow-hidden bg-inkPanel text-onInk',
  overlays: (
  <>
    <div
      className="absolute inset-0 lg:hidden"
      aria-hidden="true"
      style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel) 66%, transparent), color-mix(in srgb, var(--ink-panel) 94%, transparent) 55%)' }}
    />
    <div
      className="absolute inset-0 hidden lg:block"
      aria-hidden="true"
      style={{ background: 'linear-gradient(90deg, color-mix(in srgb, var(--ink-panel) 94%, transparent) 0%, color-mix(in srgb, var(--ink-panel) 78%, transparent) 50%, color-mix(in srgb, var(--ink-panel) 40%, transparent) 100%)' }}
    />
    <div
      className="absolute inset-0 hidden bg-[color:var(--accent-2)] lg:block"
      style={{ clipPath: 'polygon(69.5% 0, 70% 0, 60% 100%, 59.5% 100%)' }}
      aria-hidden="true"
    />
  </>
  ),
  inner: 'relative mx-auto max-w-[1120px] px-5 pb-12 pt-7 sm:px-6 lg:pb-24 lg:pt-14',
  crumbs: 'flex flex-wrap items-center gap-2 text-[13px] font-semibold text-onInkSoft',
  h1: 'mt-4 max-w-[16ch] font-heading text-[40px] font-bold leading-[1.0] tracking-[-0.022em] text-onInk [text-shadow:0_3px_18px_rgba(0,0,0,0.3)] sm:text-[clamp(40px,5.4vw,66px)]',
  intro: 'mt-5 max-w-[52ch] text-[17px] leading-[1.62] text-onInkSoft sm:text-[18px]',
  phone: 'inline-flex w-full items-center justify-center gap-2.5 rounded-[8px] bg-accent px-6 py-[14px] text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 sm:w-auto',
  phoneStyle: { boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' },
};

export default function WashTownHeader({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string; data?: unknown }) {
  return <TownHeader content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
