'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingJobs — Split panel's recent jobs, after the services (canvas "Split panel template mockup:
// built on the business's own proof", 2026-12-20). A log rather than a gallery: one ruled row per
// job, its photo on the left at 12px corners, the town and year beside it, then what was done in the
// client's words. A job with a before photo shows the pair, labelled "Before" and "After". Only
// work.projects with a photo, up to three; none, or work.hidden, no section. Every colour is a
// palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'plumbing-jobs',
  category: 'work',
  label: 'Plumbing / Recent jobs',
  consumes: ['work.title', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Before" and "After" (BS1, BS2: approved word for word by Xander, 2026-11-18). */
const BEFORE_AFTER = { before: 'Before', after: 'After' } as const;
const PLATE = 'absolute left-2 top-2 rounded-[8px] bg-inkPanel2 px-2 py-1 text-[12px] font-bold leading-none text-onInk';
const JOBS_SHOWN = 3;

export default function PlumbingJobs({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url)
    .slice(0, JOBS_SHOWN);
  if (!jobs.length) return null;

  return (
    <section id="work" className="bg-bg pb-16 lg:pb-[104px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <h2 className="border-b border-rule pb-6 text-balance font-heading text-[clamp(32px,3.8vw,46px)] font-extrabold leading-[1.04] tracking-[-0.022em] text-ink">
          <E p="work.title">{work.title}</E>
        </h2>
        <ul className="m-0 list-none p-0">
          {jobs.map((j) => {
            const alt = j.p.image?.alt?.trim() || j.p.caption?.trim() || j.p.t?.trim() || brand.name;
            const town = j.p.town?.trim() || j.p.loc?.trim();
            const townPath = j.p.town?.trim() ? `work.projects.${j.i}.town` : `work.projects.${j.i}.loc`;
            const year = j.p.yr?.trim();
            const said = j.p.caption?.trim() || j.p.t?.trim();
            const saidPath = j.p.caption?.trim() ? `work.projects.${j.i}.caption` : `work.projects.${j.i}.t`;
            return (
              <li key={j.url + j.i} className="grid items-center gap-4 border-b border-rule py-6 sm:grid-cols-[260px_1fr] sm:gap-8 lg:grid-cols-[300px_1fr]">
                {j.before ? (
                  <div className="grid aspect-[3/2] grid-cols-2 gap-1 overflow-hidden rounded-[12px]">
                    <div className="relative isolate overflow-hidden bg-bgSoft">
                      <CoverImage url={j.before} alt={j.p.before?.alt?.trim() || alt} sizes="(min-width: 1024px) 150px, 50vw" />
                      <span className={PLATE}>{BEFORE_AFTER.before}</span>
                    </div>
                    <div className="relative isolate overflow-hidden bg-bgSoft">
                      <CoverImage url={j.url} alt={alt} sizes="(min-width: 1024px) 150px, 50vw" />
                      <span className={PLATE}>{BEFORE_AFTER.after}</span>
                    </div>
                  </div>
                ) : (
                  <div className="relative isolate aspect-[3/2] overflow-hidden rounded-[12px] bg-bgSoft">
                    <CoverImage url={j.url} alt={alt} sizes="(min-width: 1024px) 300px, (min-width: 640px) 260px, 100vw" />
                  </div>
                )}
                <div>
                  {(town || year) && (
                    <p className="text-[15px] font-bold text-ink">
                      {town && <E p={townPath}>{town}</E>}
                      {town && year && ' · '}
                      {year && <E p={`work.projects.${j.i}.yr`}>{year}</E>}
                    </p>
                  )}
                  {said && <p className="mt-1 text-[17px] leading-[1.55] text-inkSoft lg:text-[18px]"><E p={saidPath}>{said}</E></p>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
