'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacJobs — Ledger's recent jobs on the home page (Xander approved the canvas "Ledger template
// mockup: built on the business's own proof" on 2026-12-20). Up to three of the client's own job
// photos, each captioned with its town and year, then what was done in the client's words. A job
// with a before photo shows the pair, labelled "Before" and "After". Only work.projects with a photo;
// none, or work.hidden, no section. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'hvac-jobs',
  category: 'work',
  label: 'HVAC / Recent jobs',
  consumes: ['work.title', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Before" and "After" (BS1, BS2: approved word for word by Xander, 2026-11-18). */
const BEFORE_AFTER = { before: 'Before', after: 'After' } as const;
const PLATE = 'absolute left-2 top-2 rounded-[4px] bg-inkPanel px-2 py-1 text-[12px] font-bold leading-none text-onInk';
const JOBS_SHOWN = 3;

export default function HvacJobs({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url)
    .slice(0, JOBS_SHOWN);
  if (!jobs.length) return null;
  const altOf = (j: (typeof jobs)[number]) => j.p.image?.alt?.trim() || j.p.caption?.trim() || j.p.t?.trim() || brand.name;
  const sizes = '(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw';

  return (
    <section id="work" className="bg-bgSoft py-16 lg:py-[96px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <h2 className="font-heading text-[34px] font-semibold leading-[1.02] tracking-[-0.005em] text-ink lg:text-[50px]">
          <E p="work.title">{work.title}</E>
        </h2>
        <ul className="mt-9 grid gap-7 sm:grid-cols-2 lg:mt-11 lg:grid-cols-3">
          {jobs.map((j) => {
            const town = j.p.town?.trim() || j.p.loc?.trim();
            const townPath = j.p.town?.trim() ? `work.projects.${j.i}.town` : `work.projects.${j.i}.loc`;
            const year = j.p.yr?.trim();
            const said = j.p.caption?.trim() || j.p.t?.trim();
            const saidPath = j.p.caption?.trim() ? `work.projects.${j.i}.caption` : `work.projects.${j.i}.t`;
            return (
              <li key={j.url + j.i}>
                <figure className="m-0">
                  {j.before ? (
                    <div className="grid aspect-[3/2] grid-cols-2 gap-1 overflow-hidden rounded-[4px]">
                      <div className="relative isolate overflow-hidden bg-bg">
                        <CoverImage url={j.before} alt={j.p.before?.alt?.trim() || altOf(j)} sizes="(min-width: 1024px) 180px, 50vw" />
                        <span className={PLATE}>{BEFORE_AFTER.before}</span>
                      </div>
                      <div className="relative isolate overflow-hidden bg-bg">
                        <CoverImage url={j.url} alt={altOf(j)} sizes="(min-width: 1024px) 180px, 50vw" />
                        <span className={PLATE}>{BEFORE_AFTER.after}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative isolate aspect-[3/2] overflow-hidden rounded-[4px] bg-bg">
                      <CoverImage url={j.url} alt={altOf(j)} sizes={sizes} />
                    </div>
                  )}
                  {(town || year || said) && (
                    <figcaption className="mt-3.5">
                      {(town || year) && (
                        <p className="text-[15px] font-bold text-ink">
                          {town && <E p={townPath}>{town}</E>}
                          {town && year && ' · '}
                          {year && <E p={`work.projects.${j.i}.yr`}>{year}</E>}
                        </p>
                      )}
                      {said && <p className="mt-0.5 text-[15px] leading-[1.5] text-inkSoft"><E p={saidPath}>{said}</E></p>}
                    </figcaption>
                  )}
                </figure>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
