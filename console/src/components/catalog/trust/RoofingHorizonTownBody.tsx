'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonTownBody — the body of a town page, a town + service page and the /areas index in
// Roofing Horizon (canvas approved 2026-11-28, Town page board). The blocks, their order and their
// wording are lib/TownPage.tsx's, as for every trade: Our services in {Town} · Recent jobs in {Town}
// · What our {Town} customers say · Working in {Town}. Horizon's look: white and soft bands, 6px
// photo corners, the readable accent for links, one review featured large beside the others, and
// the notes beside their heading.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownBody, type TownBodyLook } from '@/lib/TownPage';

export const meta = {
  id: 'roofing-horizon-town-body',
  category: 'trust',
  label: 'Roofing / Horizon town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The same word as RoofingHorizonTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Roofing';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: <span className="mb-4 block h-[2px] w-[22px] bg-accent" aria-hidden="true" />,
  h2: 'font-heading text-[clamp(32px,3.6vw,50px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink',
  bands: ['bg-bg', 'bg-bgSoft'],
  card: 'rounded-[10px] border border-rule bg-bg',
  photo: 'rounded-[6px] bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-[color:var(--accent-text)]',
  chip: 'rounded-[6px] border border-rule bg-bg',
  chipLink: 'rounded-[6px] border border-accent bg-bg text-ink transition-colors hover:bg-bgSoft',
  featuredReview: true,
  splitNotes: true,
};

export default function RoofingHorizonTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
