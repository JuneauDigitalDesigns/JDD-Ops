'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarTownBody — the body of a town page, a town + service page and the /areas index in Lawn
// Plan bar (canvas approved 2026-11-28, town page board). The blocks, their order and their wording
// are lib/TownPage.tsx's, as for every trade: Our services in {Town} · Recent jobs in {Town} · What
// our {Town} customers say · Working in {Town}. Plan bar's look: white sections split by hairlines,
// square corners, the readable accent for links, one review featured beside the others, and the
// notes beside their heading.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownBody, type TownBodyLook } from '@/lib/TownPage';

export const meta = {
  id: 'lawn-planbar-town-body',
  category: 'trust',
  label: 'Lawn / Plan bar town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The same word as LawnPlanBarTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Lawn Care';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: null,
  h2: 'font-heading text-[clamp(30px,3.2vw,46px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink',
  bands: ['border-t border-rule bg-bg', 'border-t border-rule bg-bg'],
  card: 'border border-rule bg-bg',
  photo: 'bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-[color:var(--accent-text)]',
  chip: 'border border-rule bg-bg',
  chipLink: 'border border-accent bg-bg text-ink transition-colors hover:bg-bgSoft',
  featuredReview: true,
  splitNotes: true,
};

export default function LawnPlanBarTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
