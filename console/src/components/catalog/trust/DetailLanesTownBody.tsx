'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesTownBody — the body of a town page (/areas/<town>), a town + service page and the
// /areas index, in the Car detailing Lanes look (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28): white sections split by hairlines, headings in the heading face,
// flat cards with a hairline edge, square-cornered photos, and the notes beside their heading. The
// blocks, their order and their wording are lib/TownPage.tsx's (approved 2026-11-12):
//   town page:  Our services in {Town} · Recent jobs in {Town} · What our {Town} customers say ·
//               Working in {Town}
//   spoke:      the jobs and reviews tagged to both, then "More of our work in {Town}" and
//               "About our {service} service"
//   /areas:     every town served; the main city links home, a town page is linked, the rest are text
// Each block is hidden when it has no data and carries `data-src` for the local SEO checks. Each
// block has its own `rv` reveal, so this component is in SELF_ANIMATED (revealPolicy.ts).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownBody, type TownBodyLook } from '@/lib/TownPage';

export const meta = {
  id: 'detail-lanes-town-body',
  category: 'trust',
  label: 'Car Detailing Lanes / Town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does: the /areas index labels a town page link "{Trade} in {Town}". The same
 *  word as DetailLanesTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Car Detailing';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: null,
  h2: 'font-heading text-[clamp(30px,3vw,42px)] font-bold leading-[1.08] tracking-[-0.03em] text-ink',
  bands: ['border-t border-rule bg-bg', 'border-t border-rule bg-bg'],
  card: 'rounded-[4px] border border-rule bg-bg',
  photo: 'rounded-[4px] bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-[color:var(--accent-text)]',
  chip: 'rounded-[4px] border border-rule',
  chipLink: 'rounded-[4px] border border-rule text-ink transition-colors hover:border-accent',
  // The notes beside their heading, as every Lanes row is.
  splitNotes: true,
};

export default function DetailLanesTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
