'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskTownBody — the body of a town page, a town + service page and the /areas index in
// Plumbing Front desk (canvas approved 2026-11-28, Town page board). The blocks, their order and
// their wording are lib/TownPage.tsx's, as for every trade: Our services in {Town} · Recent jobs in
// {Town} · What our {Town} customers say · Working in {Town}. Front desk's look: white all the way
// down, the short accent rule over each heading, 6px corners, the readable accent for links, and
// the notes beside their heading.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownBody, type TownBodyLook } from '@/lib/TownPage';

export const meta = {
  id: 'plumbing-desk-town-body',
  category: 'trust',
  label: 'Plumbing / Front desk town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The same word as PlumbingDeskTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'Plumbing';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: <span className="mb-4 block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />,
  h2: 'font-heading text-[clamp(28px,3vw,40px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink',
  bands: ['bg-bg', 'bg-bg'],
  card: 'rounded-[6px] border border-rule bg-bg',
  photo: 'rounded-[6px] bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-[color:var(--accent-text)]',
  chip: 'rounded-[4px] bg-bgSoft',
  chipLink: 'rounded-[4px] border border-accent bg-bg text-ink transition-colors hover:bg-bgSoft',
  splitNotes: true,
};

export default function PlumbingDeskTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />;
}
