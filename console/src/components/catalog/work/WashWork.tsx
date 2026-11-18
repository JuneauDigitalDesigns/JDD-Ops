'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashWork — pressure washing job photos (Xander approved the mockup 2026-11-18): "Our Work" /
// "Before and After" (work.eyebrow / work.title). Only the client's REAL job photos
// (work.projects with an image), through <CoverImage>; nothing staged or stock. The section is gone
// when there are none, or while work.hidden is set.
//
// A job with a before photo (@jdd/schema v1.41.0, Project.before; Xander, 2026-11-18) is drawn as
// ONE pair split by the clean line: the before on the left, the after (`image`) on the right, a lime
// stripe in accent2 between them, labelled "Before" and "After" (BS1, BS2: approved word for word by
// Xander, 2026-11-18). A job with one photo shows it whole. Each photo's alt is its own caption, nothing added.
// The caption and location show only when the client gave them. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'wash-work',
  category: 'work',
  label: 'Pressure Washing / Job photos',
  consumes: ['work.eyebrow', 'work.title', 'work.sub', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The diagonal the clean line runs along: the before is left of it, the after right. */
const LEFT = 'polygon(0 0, 54% 0, 46% 100%, 0 100%)';
const RIGHT = 'polygon(54% 0, 100% 0, 100% 100%, 46% 100%)';
const LINE = 'polygon(53.3% 0, 54.7% 0, 46.7% 100%, 45.3% 100%)';
const LABEL = 'absolute bottom-3 rounded-[6px] px-2.5 py-1 text-[11.5px] font-bold uppercase tracking-[0.12em] text-onInk';
const LABEL_BG = { background: 'color-mix(in srgb, var(--ink-panel) 78%, transparent)' };
const SIZES = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw';

export default function WashWork({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url);
  if (!jobs.length) return null;

  return (
    <section id="work" className="bg-bg py-16 lg:py-24">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="max-w-[60ch]">
          <span className="block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
          {work.eyebrow && (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
              <E p="work.eyebrow">{work.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[44px]">
            <E p="work.title">{work.title}</E>
          </h2>
          {work.sub?.trim() && (
            <p className="mt-3.5 text-[17px] leading-[1.65] text-inkSoft">
              <E p="work.sub">{work.sub}</E>
            </p>
          )}
        </div>

        <div className="rv-stagger mt-9 grid gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-5">
          {jobs.map(({ p, i, url, before }) => {
            const alt = p.image?.alt?.trim() || p.t?.trim() || brand.name;
            return (
            <figure key={url + i} className="shadow-brand-1 overflow-hidden rounded-[12px] border border-rule bg-bg">
              <div className="relative isolate aspect-[4/3] overflow-hidden bg-bgSoft">
                {before ? (
                  <>
                    <div className="absolute inset-0" style={{ clipPath: LEFT }}>
                      <CoverImage url={before} alt={p.before?.alt?.trim() || alt} sizes={SIZES} />
                    </div>
                    <div className="absolute inset-0" style={{ clipPath: RIGHT }}>
                      <CoverImage url={url} alt={alt} sizes={SIZES} />
                    </div>
                    <span className="absolute inset-0 bg-[color:var(--accent-2)]" style={{ clipPath: LINE }} aria-hidden="true" />
                    <span className={`${LABEL} left-3`} style={LABEL_BG}>Before</span>
                    <span className={`${LABEL} right-3`} style={LABEL_BG}>After</span>
                  </>
                ) : (
                  <CoverImage url={url} alt={alt} sizes={SIZES} />
                )}
              </div>
              {(p.caption?.trim() || p.loc?.trim()) && (
                <figcaption className="px-4 py-3.5">
                  {p.caption?.trim() && (
                    <span className="block text-[14.5px] font-semibold leading-[1.4] text-ink"><E p={`work.projects.${i}.caption`}>{p.caption}</E></span>
                  )}
                  {p.loc?.trim() && (
                    <span className="mt-0.5 block text-[13px] text-inkSoft"><E p={`work.projects.${i}.loc`}>{p.loc}</E></span>
                  )}
                </figcaption>
              )}
            </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
