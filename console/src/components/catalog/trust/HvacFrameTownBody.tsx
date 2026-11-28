'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameTownBody — the body of a town page, a town + service page and the /areas index in the
// HVAC Full frame look (Xander approved the canvas "HVAC Full frame template mockup" on 2026-11-28).
// What it shows, and when, is lib/TownPage.tsx's, shared by every trade: our services in the town,
// recent jobs there, the town's customers' reviews (the first featured beside the others) and
// "Working in {Town}" with the notes beside their heading. No bars over the headings: this template's
// shape is the solid block. On a wide desktop the text keeps clear of the form rail. Each block is
// hidden when it has no data and carries data-src for the local SEO checks; each has its own `rv`
// reveal, so this component is in SELF_ANIMATED (revealPolicy.ts). Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { TownBody, type TownBodyLook } from '@/lib/TownPage';

export const meta = {
  id: 'hvac-frame-town-body',
  category: 'trust',
  label: 'HVAC Full frame / Town page body',
  consumes: ['areaPages', 'extensions.serviceArea', 'extensions.townNotes', 'work.projects', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'services.items', 'servicePages', 'brand.address'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The same word as HvacFrameTownHeader's TRADE (town-pages.test.mjs). */
export const TRADE = 'HVAC';

const LOOK: TownBodyLook = {
  trade: TRADE,
  cap: null,
  h2: 'font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.025em] text-ink lg:text-[40px]',
  bands: ['bg-bg', 'bg-bgSoft'],
  card: 'rounded-[14px] bg-bg ring-1 ring-rule',
  photo: 'rounded-[10px] bg-bgSoft',
  muted: 'text-inkSoft',
  link: 'text-accent',
  chip: 'rounded-full border border-rule bg-bg',
  chipLink: 'rounded-full border border-accent bg-bg text-accent transition-colors hover:bg-bgSoft',
  featuredReview: true,
  splitNotes: true,
};

export default function HvacFrameTownBody({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string }) {
  return (
    // lib/TownPage.tsx draws 1120 wide; on a wide desktop it takes this template's width and keeps clear of the rail.
    <div className="xl:[&_.mx-auto]:max-w-[1280px] xl:[&_.mx-auto]:pl-12 xl:[&_.mx-auto]:pr-[468px]">
      <TownBody content={content} townSlug={townSlug} serviceSlug={serviceSlug} look={LOOK} />
    </div>
  );
}
