'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashTownBody — the body of a town page (/areas/<town>), a town + service page
// (/areas/<town>/<service>) and the /areas index, in the approved pressure washing look (Xander
// 2026-11-18). The blocks, their order and their wording are lib/TownPage.tsx's (approved
// 2026-11-12):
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
  id: 'wash-town-body',
  category: 'trust',
  label: 'Pressure Washing / Town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does: the /areas index labels a town page link "{Trade} in {Town}". The same
 *  word as WashTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Pressure Washing';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: <span className="mb-[18px] block h-1 w-11 bg-[color:var(--accent-2)]" aria-hidden="true" />,
  h2: 'font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[38px]',
  bands: ['bg-bg', 'bg-bgSoft'],
  card: 'shadow-brand-1 rounded-[12px] border border-rule bg-bg',
  photo: 'shadow-brand-2 rounded-[12px] bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-accent',
  chip: 'rounded-full border border-rule bg-bg',
  chipLink: 'rounded-full border border-accent bg-bg text-accent transition-colors hover:bg-bgSoft',
  // Visual upgrade (Xander, 2026-11-26): with three reviews or more the first is drawn large, and
  // "Working in {Town}" sits beside its heading.
  featuredReview: true,
  splitNotes: true,
};

export default function WashTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
