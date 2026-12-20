'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnJobs — Garden's recent jobs, straight under the hero (canvas "Garden template mockup: built on
// the business's own proof", 2026-12-20). Garden leads with the work: one large job and up to two
// beside it, soft round corners, each captioned with its town and year, then what was done in the
// client's words. A job with a before photo shows the pair, labelled "Before" and "After". Only
// work.projects with a photo; none, or work.hidden, no section. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'lawn-jobs',
  category: 'work',
  label: 'Lawn / Recent jobs',
  consumes: ['work.title', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Before" and "After" (BS1, BS2: approved word for word by Xander, 2026-11-18). */
const BEFORE_AFTER = { before: 'Before', after: 'After' } as const;
const PLATE = 'absolute left-2.5 top-2.5 rounded-full bg-inkPanel2 px-2.5 py-1 text-[12px] font-bold leading-none text-onInk';
const JOBS_SHOWN = 3;

type Job = { p: SiteContent['work']['projects'][number]; i: number; url: string; before: string };

function JobFigure({ j, brand, big }: { j: Job; brand: string; big: boolean }) {
  const alt = j.p.image?.alt?.trim() || j.p.caption?.trim() || j.p.t?.trim() || brand;
  const town = j.p.town?.trim() || j.p.loc?.trim();
  const townPath = j.p.town?.trim() ? `work.projects.${j.i}.town` : `work.projects.${j.i}.loc`;
  const year = j.p.yr?.trim();
  const said = j.p.caption?.trim() || j.p.t?.trim();
  const saidPath = j.p.caption?.trim() ? `work.projects.${j.i}.caption` : `work.projects.${j.i}.t`;
  const ratio = big ? 'aspect-[4/3]' : 'aspect-[16/9]';
  const sizes = big ? '(min-width: 1024px) 620px, 100vw' : '(min-width: 1024px) 460px, 100vw';
  return (
    <figure className="m-0">
      {j.before ? (
        <div className={`grid ${ratio} grid-cols-2 gap-1.5 overflow-hidden rounded-[22px]`}>
          <div className="relative isolate overflow-hidden bg-bgSoft">
            <CoverImage url={j.before} alt={j.p.before?.alt?.trim() || alt} sizes="(min-width: 1024px) 310px, 50vw" />
            <span className={PLATE}>{BEFORE_AFTER.before}</span>
          </div>
          <div className="relative isolate overflow-hidden bg-bgSoft">
            <CoverImage url={j.url} alt={alt} sizes="(min-width: 1024px) 310px, 50vw" />
            <span className={PLATE}>{BEFORE_AFTER.after}</span>
          </div>
        </div>
      ) : (
        <div className={`relative isolate ${ratio} overflow-hidden rounded-[22px] bg-bgSoft`}>
          <CoverImage url={j.url} alt={alt} sizes={sizes} />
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
          {said && <p className="mt-0.5 text-[16px] leading-[1.5] text-inkSoft"><E p={saidPath}>{said}</E></p>}
        </figcaption>
      )}
    </figure>
  );
}

export default function LawnJobs({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs: Job[] = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url)
    .slice(0, JOBS_SHOWN);
  if (!jobs.length) return null;
  const [lead, ...rest] = jobs;

  return (
    <section id="work" className="bg-bg pb-10 pt-16 lg:pb-12 lg:pt-24">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <h2 className="text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink">
          <E p="work.title">{work.title}</E>
        </h2>
        <div className={`mt-9 grid gap-6 ${rest.length ? 'lg:grid-cols-[1.35fr_1fr]' : 'lg:max-w-[760px]'}`}>
          <JobFigure j={lead} brand={brand.name} big />
          {rest.length > 0 && (
            <div className="grid content-start gap-6">
              {rest.map((j) => <JobFigure key={j.url + j.i} j={j} brand={brand.name} big={false} />)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
