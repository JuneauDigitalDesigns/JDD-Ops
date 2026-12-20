'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailJobs — Glass's recent jobs, straight under the hero (canvas "Glass template mockup: built on
// the business's own proof", 2026-12-20). A showcase: the newest job wide and large (its before and
// after side by side when there is a before photo), the next two beside each other under it, each
// captioned with its town and year, then what was done in the client's words. The pair is labelled
// "Before" and "After". Only work.projects with a photo, up to three; none, or work.hidden, no section.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'detail-jobs',
  category: 'work',
  label: 'Car Detailing / Recent jobs',
  consumes: ['work.title', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Before" and "After" (BS1, BS2: approved word for word by Xander, 2026-11-18). */
const BEFORE_AFTER = { before: 'Before', after: 'After' } as const;
const PLATE = 'absolute left-3 top-3 rounded-[6px] bg-bg px-2.5 py-1 text-[12px] font-bold leading-none text-ink';
const JOBS_SHOWN = 3;

type Job = { p: SiteContent['work']['projects'][number]; i: number; url: string; before: string };

function Caption({ j, big }: { j: Job; big: boolean }) {
  const town = j.p.town?.trim() || j.p.loc?.trim();
  const townPath = j.p.town?.trim() ? `work.projects.${j.i}.town` : `work.projects.${j.i}.loc`;
  const year = j.p.yr?.trim();
  const said = j.p.caption?.trim() || j.p.t?.trim();
  const saidPath = j.p.caption?.trim() ? `work.projects.${j.i}.caption` : `work.projects.${j.i}.t`;
  if (!town && !year && !said) return null;
  return (
    <figcaption className={big ? 'mt-4' : 'mt-3.5'}>
      {(town || year) && (
        <p className="text-[15px] font-bold text-ink">
          {town && <E p={townPath}>{town}</E>}
          {town && year && ' · '}
          {year && <E p={`work.projects.${j.i}.yr`}>{year}</E>}
        </p>
      )}
      {said && <p className={`mt-0.5 leading-[1.5] text-inkSoft ${big ? 'text-[17px] lg:text-[18px]' : 'text-[16px]'}`}><E p={saidPath}>{said}</E></p>}
    </figcaption>
  );
}

export default function DetailJobs({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs: Job[] = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url)
    .slice(0, JOBS_SHOWN);
  if (!jobs.length) return null;
  const [lead, ...rest] = jobs;
  const altOf = (j: Job) => j.p.image?.alt?.trim() || j.p.caption?.trim() || j.p.t?.trim() || brand.name;

  return (
    <section id="work" className="bg-bg pb-10 pt-16 sm:pb-14 sm:pt-[104px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <h2 className="text-balance text-center font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink">
          <E p="work.title">{work.title}</E>
        </h2>

        <figure className="m-0 mt-10 sm:mt-12">
          {lead.before ? (
            <div className="grid gap-1.5 overflow-hidden rounded-[8px] sm:aspect-[21/9] sm:grid-cols-2">
              <div className="relative isolate aspect-[4/3] overflow-hidden bg-bgSoft sm:aspect-auto">
                <CoverImage url={lead.before} alt={lead.p.before?.alt?.trim() || altOf(lead)} sizes="(min-width: 1024px) 560px, (min-width: 640px) 50vw, 100vw" />
                <span className={PLATE}>{BEFORE_AFTER.before}</span>
              </div>
              <div className="relative isolate aspect-[4/3] overflow-hidden bg-bgSoft sm:aspect-auto">
                <CoverImage url={lead.url} alt={altOf(lead)} sizes="(min-width: 1024px) 560px, (min-width: 640px) 50vw, 100vw" />
                <span className={PLATE}>{BEFORE_AFTER.after}</span>
              </div>
            </div>
          ) : (
            <div className="relative isolate aspect-[4/3] overflow-hidden rounded-[8px] bg-bgSoft sm:aspect-[21/9]">
              <CoverImage url={lead.url} alt={altOf(lead)} sizes="(min-width: 1024px) 1080px, 100vw" />
            </div>
          )}
          <Caption j={lead} big />
        </figure>

        {rest.length > 0 && (
          <div className="mt-9 grid gap-6 sm:grid-cols-2">
            {rest.map((j) => (
              <figure key={j.url + j.i} className="m-0">
                {j.before ? (
                  <div className="grid aspect-[16/10] grid-cols-2 gap-1 overflow-hidden rounded-[8px]">
                    <div className="relative isolate overflow-hidden bg-bgSoft">
                      <CoverImage url={j.before} alt={j.p.before?.alt?.trim() || altOf(j)} sizes="(min-width: 1024px) 270px, 50vw" />
                      <span className={PLATE}>{BEFORE_AFTER.before}</span>
                    </div>
                    <div className="relative isolate overflow-hidden bg-bgSoft">
                      <CoverImage url={j.url} alt={altOf(j)} sizes="(min-width: 1024px) 270px, 50vw" />
                      <span className={PLATE}>{BEFORE_AFTER.after}</span>
                    </div>
                  </div>
                ) : (
                  <div className="relative isolate aspect-[16/10] overflow-hidden rounded-[8px] bg-bgSoft">
                    <CoverImage url={j.url} alt={altOf(j)} sizes="(min-width: 1024px) 540px, (min-width: 640px) 50vw, 100vw" />
                  </div>
                )}
                <Caption j={j} big={false} />
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
