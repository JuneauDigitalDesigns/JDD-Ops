'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingTownBody — the body of a town page (/areas/<town>), a town + service page
// (/areas/<town>/<service>) and the /areas index, in RoofingServiceHeader / RoofingServiceDetail's language. Xander approved the mockups
// "HVAC Town Pages" on 2026-11-12; the blocks, their order and their wording are lib/TownPage.tsx's:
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
  id: 'roofing-town-body',
  category: 'trust',
  label: 'Roofing / Town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does: the /areas index labels a town page link "{Trade} in {Town}". The same
 *  word as RoofingTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Roofing';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: <span className="mb-4 block h-[2px] w-[22px] bg-accent" aria-hidden="true" />,
  h2: 'font-heading text-[clamp(32px,4vw,50px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink',
  bands: ['bg-bg', 'bg-bgSoft'],
  card: 'shadow-brand-1 rounded-[6px] border border-rule bg-bg',
  photo: 'rounded-[4px_4px_6px_6px] border border-rule bg-bg',
  muted: 'text-inkSoft',
  // The clay accent as text: amber (accent2) on white is 2:1 and fails as a link colour.
  link: 'text-accent',
  chip: 'rounded-[4px] border border-rule bg-bg',
  chipLink: 'rounded-[4px] border border-[color:var(--accent-2)] bg-bg text-ink transition-colors hover:bg-bgSoft',
  // Visual upgrade (2026-11-21, canvas Town board): reviews as Roofing's pull quotes, the notes
  // beside their heading.
  quoteReviews: true,
  splitNotes: true,
};

export default function RoofingTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
