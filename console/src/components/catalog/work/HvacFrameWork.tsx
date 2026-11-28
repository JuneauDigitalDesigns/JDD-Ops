'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameWork — the HVAC Full frame job photos (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). The first of the client's real jobs runs edge to edge (a job with a
// before photo is a pair split by a plain gap, labelled "Before" and "After"), with its caption and
// town on a white block at the lower left. Up to three more follow as photo tiles. Only the client's
// own job photos (work.projects with an image), nothing staged; none, or work.hidden, no section.
// Each photo's alt is its own caption, nothing added. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'hvac-frame-work',
  category: 'work',
  label: 'HVAC Full frame / Job photos',
  consumes: ['work.eyebrow', 'work.title', 'work.projects', 'work.hidden'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Before" and "After" (BS1, BS2: approved word for word by Xander, 2026-11-18). */
const BEFORE_AFTER = { before: 'Before', after: 'After' } as const;
const PLATE = 'absolute left-4 top-4 rounded-[6px] bg-inkPanel px-[11px] py-[5px] text-[12px] font-bold uppercase leading-none tracking-[0.1em] text-onInk';

export default function HvacFrameWork({ content = CONTENT }: { content?: SiteContent }) {
  const { work, brand } = content;
  if (work.hidden) return null;
  const jobs = work.projects
    .map((p, i) => ({ p, i, url: p.image?.url?.trim() ?? '', before: p.before?.url?.trim() ?? '' }))
    .filter((j) => j.url);
  if (!jobs.length) return null;
  const [lead, ...more] = jobs;
  const altOf = (j: (typeof jobs)[number]) => j.p.image?.alt?.trim() || j.p.t?.trim() || brand.name;

  return (
    <section id="work" data-frame-panel="about">
      <div className="relative isolate flex flex-col bg-bg lg:block lg:min-h-[580px]">
        <div className="relative h-[320px] sm:h-[440px] lg:absolute lg:inset-0 lg:h-auto">
          {lead.before ? (
            <div className="absolute inset-0 grid grid-cols-2 gap-1 bg-bg">
              <div className="relative isolate overflow-hidden">
                <CoverImage url={lead.before} alt={lead.p.before?.alt?.trim() || altOf(lead)} sizes="50vw" />
                <span className={PLATE}>{BEFORE_AFTER.before}</span>
              </div>
              <div className="relative isolate overflow-hidden">
                <CoverImage url={lead.url} alt={altOf(lead)} sizes="50vw" />
                <span className={PLATE}>{BEFORE_AFTER.after}</span>
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 isolate overflow-hidden"><CoverImage url={lead.url} alt={altOf(lead)} sizes="100vw" /></div>
          )}
        </div>
        <div className="relative z-[2] bg-bg px-5 py-7 sm:px-8 lg:absolute lg:bottom-12 lg:left-12 lg:max-w-[480px] lg:rounded-[6px] lg:px-[30px] lg:py-[26px]">
          {work.eyebrow && <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent"><E p="work.eyebrow">{work.eyebrow}</E></p>}
          {lead.p.caption?.trim() ? (
            <p className="mt-2 font-heading text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-ink"><E p={`work.projects.${lead.i}.caption`}>{lead.p.caption}</E></p>
          ) : (
            <p className="mt-2 font-heading text-[24px] font-bold leading-[1.2] tracking-[-0.015em] text-ink"><E p="work.title">{work.title}</E></p>
          )}
          {lead.p.loc?.trim() && <p className="mt-1 text-[14px] text-inkSoft"><E p={`work.projects.${lead.i}.loc`}>{lead.p.loc}</E></p>}
        </div>
      </div>

      {more.length > 0 && (
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-6 xl:px-12">
          <ul className="grid gap-4 sm:grid-cols-3 xl:mr-[420px]">
            {more.slice(0, 3).map((j) => (
              <li key={j.url + j.i}>
                <figure className="m-0">
                  <div className="relative isolate aspect-[4/3] overflow-hidden rounded-[10px] bg-bgSoft"><CoverImage url={j.url} alt={altOf(j)} sizes="(min-width: 1280px) 260px, (min-width: 640px) 33vw, 100vw" /></div>
                  {(j.p.caption?.trim() || j.p.loc?.trim()) && (
                    <figcaption className="mt-2.5 text-[14px]">
                      {j.p.caption?.trim() && <b className="block font-semibold text-ink"><E p={`work.projects.${j.i}.caption`}>{j.p.caption}</E></b>}
                      {j.p.loc?.trim() && <span className="text-inkSoft"><E p={`work.projects.${j.i}.loc`}>{j.p.loc}</E></span>}
                    </figcaption>
                  )}
                </figure>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
