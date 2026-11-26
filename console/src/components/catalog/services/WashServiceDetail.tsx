'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashServiceDetail — the body of one per-service page (/services/<slug>), blocks 4 to 12 of
// service-page-spec.md §3, in the approved pressure washing look (Xander 2026-11-18). Every block
// renders ONE service's own content and is omitted when its data is absent (D5); no block is a
// site-wide section, so no two service pages share a body.
//   Our work                  job photos tagged to this service (client photos only, never stock)
//   About {service}           services.items[i].page.body       (generated: facts + general trade knowledge)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes   (the items the client ticked)
//   Signs it's time to call   typicalJobs[] + page.signNotes    (a LIGHT band: the closing call to
//                                                               action is this page's one dark band)
//   What to expect            services.items[i].page.expect     (generated from stated facts)
//   Areas we serve            services.items[i].areas           (own towns only, hidden if none)
//   Common questions          tagged customer questions, then page.faq (3 to 5)
//   Proof                     a review tagged to this service
//   Related services          2 to 3 sibling services that have pages, same tag first
// "Starting at" and "Ask for a quote" are in WashServiceHeader. Block 13 is WashFinalCta, which
// wirePages gives the same serviceSlug, so its form opens with the service.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. The headings are the shared
// service page wording, approved word for word on 2026-11-10.
// ─────────────────────────────────────────────────────────────────────────────
import { Check, MapPin, Plus, ArrowRight, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { ServiceNearbyTowns, ServicePriceFactors, type ServiceBlockLook } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink } from '@/lib/ReviewCardLink';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { WorkCarousel } from '@/lib/PhotoCarousel';
import {
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, listWithNotes, ourWorkPhotos, serviceFacts,
} from '@/lib/servicePage';

export const meta = {
  id: 'wash-service-detail',
  category: 'services',
  label: 'Pressure Washing / Service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (the same words as every trade's service page). */
export const SERVICE_PAGE_WORDS = {
  included: "What's included",
  signs: "Signs it's time to call",
  expect: 'What to expect',
  startingAt: 'Starting at',
  askForQuote: 'Ask for a quote',
  areas: 'Areas we serve',
  areasEyebrow: 'Service area',
  brands: 'Brands we work with',
  questions: 'Common questions',
  related: 'Related services',
} as const;

/** The lime clean line that caps every heading. */
const Cap = ({ center = false }: { center?: boolean }) => (
  <span className={`mb-[18px] block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)] ${center ? 'mx-auto' : ''}`} aria-hidden="true" />
);

const H2 = 'font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[38px]';

/** How this trade draws the two town-era blocks (lib/TownPage.tsx; approved 2026-11-12). */
const blockLook = (band: string): ServiceBlockLook => ({
  cap: <Cap />,
  h2: H2,
  band,
  card: 'shadow-brand-1 rounded-[12px] border border-rule bg-bg',
  link: 'text-accent',
});

export default function WashServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const W = SERVICE_PAGE_WORDS;
  const U = SERVICE_UPGRADE_WORDS;
  const { brand } = content;
  const n = s.index;
  const city = primaryCity(content);
  // The photos' alt is the page's own heading, "{service} in {city}": facts, never a guess.
  const headline = city ? `${s.t} in ${city}` : s.t;
  const work = ourWorkPhotos(content, s);
  const about = aboutParagraphs(s);
  const facts = serviceFacts(content, s, { howLong: U.howLong, areas: W.areas, brands: W.brands });
  const included = listWithNotes(s, 'included');
  const signs = listWithNotes(s, 'typicalJobs');
  const expect = (Array.isArray((s.item.page as { expect?: unknown } | undefined)?.expect)
    ? ((s.item.page as { expect: unknown[] }).expect)
    : []
  )
    .map((v, i) => ({ text: typeof v === 'string' ? v.trim() : '', i }))
    .filter((x) => x.text);
  const areas = serviceList(s, 'areas');
  const questions = serviceQuestions(content, s);
  const { reviews } = serviceProof(content, s);
  const related = relatedServices(content, s);
  const review = reviews[0];

  return (
    <>
      {work.length > 0 && (
        <section className="rv bg-bg pb-4 pt-14 lg:pt-20">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{U.ourWork}</h2>
            <div className="mt-7">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame="shadow-brand-2 rounded-[14px] bg-bgSoft"
                aspect="aspect-[3/2] lg:aspect-[16/9]"
              />
            </div>
          </div>
        </section>
      )}

      {(about.length > 0 || facts.length > 0) && (
        <section className="rv bg-bg py-14 lg:py-20">
          <div className={`mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:gap-14 ${about.length && facts.length ? 'lg:grid-cols-[1.6fr_1fr]' : ''}`}>
            {about.length > 0 && (
              <div>
                <Cap />
                <h2 className={H2}>
                  {U.about} <E p={`services.items.${n}.t`}>{s.t}</E>
                </h2>
                {about.map((p) => (
                  <p key={p.path} className="mt-5 max-w-[62ch] text-[17px] leading-[1.72] text-ink">
                    <E p={p.path}>{p.text}</E>
                  </p>
                ))}
              </div>
            )}
            {facts.length > 0 && (
              <aside className="relative overflow-hidden rounded-[14px] bg-bgSoft p-6 shadow-[inset_0_0_0_1px_var(--rule)] lg:mt-[22px] lg:p-7">
                <span className="absolute inset-x-0 top-0 h-1 bg-[color:var(--accent-2)]" aria-hidden="true" />
                <h2 className="font-heading text-[21px] font-bold leading-[1.15] text-ink">{U.facts}</h2>
                <dl className="mt-1">
                  {facts.map((f, k) => (
                    <div key={f.label} className={k ? 'mt-3.5 border-t border-rule pt-3.5' : 'mt-3.5'}>
                      <dt className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-inkSoft">{f.label}</dt>
                      <dd className="mt-1 font-heading text-[18px] font-semibold leading-[1.3] text-ink">
                        {f.values.map((v, j) => (
                          <span key={v.path}>{j > 0 && ', '}<E p={v.path}>{v.text}</E></span>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </aside>
            )}
          </div>
        </section>
      )}

      {included.length > 0 && (
        <section className="rv bg-bgSoft py-14 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.included}</h2>
            <ul className="rv-stagger mt-8 grid gap-3.5 sm:grid-cols-2">
              {included.map((x) => (
                <li key={x.path} className="shadow-brand-1 flex items-start gap-4 rounded-[12px] border border-rule bg-bg p-5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-accentFg" aria-hidden="true">
                    <Check size={16} weight="bold" />
                  </span>
                  <span className="min-w-0">
                    <b className="block text-[16px] font-semibold leading-[1.4] text-ink"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1 block text-[14.5px] leading-[1.55] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* What affects the price: the client's own answer to Q5, hidden when they gave none. */}
      <ServicePriceFactors s={s} look={blockLook('bg-bg')} />

      {/* Light by decision (Xander 2026-11-18): the closing call to action is the one dark band. */}
      {signs.length > 0 && (
        <section className="rv bg-bg py-14 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <div className="shadow-brand-1 rounded-[16px] border border-rule bg-bg p-7 lg:p-12">
              <Cap />
              <h2 className={H2}>{W.signs}</h2>
              <ul className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {signs.map((x) => (
                  <li key={x.path} className="flex items-start gap-4 rounded-[12px] border border-rule bg-bgSoft p-5">
                    <span className="sign-ring mt-1.5 h-3 w-3 shrink-0 rounded-full bg-accent text-accent" aria-hidden="true" />
                    <span className="min-w-0">
                      <b className="block text-[16px] font-semibold leading-[1.4] text-ink"><E p={x.path}>{x.text}</E></b>
                      {x.note && <span className="mt-1 block text-[14.5px] leading-[1.55] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                    </span>
                  </li>
                ))}
              </ul>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[8px] bg-accent px-6 py-[13px] text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105"
                >
                  <Phone size={18} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {expect.length > 0 && (
        <section className="rv bg-bgSoft py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.expect}</h2>
            <ol className="mt-7">
              {expect.map((x, k) => (
                <li key={x.i} className="relative pb-[26px] pl-[62px] text-[16.5px] leading-[1.55] text-ink last:pb-0">
                  <span className="shadow-brand-2 absolute left-0 top-[-4px] grid h-10 w-10 place-items-center rounded-full bg-bg font-heading text-[18px] font-bold text-accent" aria-hidden="true">
                    {k + 1}
                  </span>
                  {k < expect.length - 1 && <span className="absolute bottom-0.5 left-[19px] top-[42px] w-0.5 bg-rule" aria-hidden="true" />}
                  <E p={`services.items.${n}.page.expect.${x.i}`}>{x.text}</E>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {areas.length > 0 && (
        <section className="rv border-t border-rule bg-bgSoft py-14 lg:py-[72px]">
          <div className="mx-auto grid max-w-[1120px] items-center gap-9 px-5 sm:px-6 lg:grid-cols-[1fr_1.3fr] lg:gap-12">
            <div>
              <Cap />
              <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">{W.areasEyebrow}</p>
              <h2 className={`mt-3 ${H2}`}>{W.areas}</h2>
              <a href={brand.phoneHref} className="mt-4 inline-flex items-center gap-2 font-heading text-[20px] font-bold text-accent">
                <E p="brand.phone">{brand.phone}</E>
              </a>
            </div>
            <ul className="flex flex-wrap gap-2.5">
              {areas.map((x) => (
                <li key={x.i} className="flex items-center gap-[7px] rounded-full border border-rule bg-bg px-4 py-[9px] text-[14.5px] font-semibold text-ink">
                  <MapPin size={14} weight="fill" className="text-accent" aria-hidden="true" />
                  <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* {Service} in nearby towns: the town + service pages the site has, hidden until one exists. */}
      <ServiceNearbyTowns content={content} s={s} look={blockLook('bg-bg')} />

      {questions.length > 0 && (
        <section id="questions" className="rv scroll-mt-20 bg-bg py-14 lg:py-20">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <div className="mx-auto max-w-[620px] text-center">
              <Cap center />
              <h2 className={H2}>{W.questions}</h2>
            </div>
            <div className="mx-auto mt-9 max-w-[760px] border-t border-rule">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-1 py-[20px] text-[16.5px] font-semibold leading-[1.35] text-ink transition-colors group-open:text-accent [&::-webkit-details-marker]:hidden">
                    <E p={`${f.path}.q`}>{f.q}</E>
                    <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[62ch] px-1 pb-[24px] text-[15.5px] leading-[1.72] text-inkSoft">
                    <E p={`${f.path}.a`}>{f.a}</E>
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {review && (
        <section className="rv bg-bgSoft py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <figure className="shadow-brand-1 relative flex flex-col justify-center rounded-[14px] border border-rule bg-bg p-7 lg:p-10">
              {review.stars && <div className="mb-5 tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(review.stars)}</div>}
              <blockquote className="max-w-[30ch] text-[clamp(20px,2vw,26px)] font-medium leading-[1.4] tracking-[-0.012em] text-ink">
                <E p={`${review.path}.q`}>{review.q}</E>
              </blockquote>
              <figcaption className="mt-7 flex items-center gap-3">
                <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full bg-accent font-heading text-[20px] font-bold text-accentFg" aria-hidden="true">
                  {review.a.charAt(0)}
                </span>
                <span>
                  <b className="block text-[15px] font-semibold text-ink"><E p={`${review.path}.a`}>{review.a}</E></b>
                  {review.r && <small className="text-[13px] text-inkSoft">{review.r}</small>}
                </span>
              </figcaption>
              {/* The card is already `relative`, so its link fills it. */}
              <ReviewCardLink review={review} className="mt-5 text-[14px] text-accent" />
            </figure>
            {/* The section has no heading: the link to all reviews follows the review. */}
            <ProfileReviewsLink extensions={content.extensions} className="text-[14px] text-accent" wrap="mt-6" />
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-9 grid gap-[18px] lg:grid-cols-3">
              {related.map((r) => {
                const img = (r.item.image as { url?: string } | undefined)?.url;
                return (
                  <li key={r.slug}>
                    <a href={r.href!} className="group shadow-brand-1 flex items-center gap-4 rounded-[12px] border border-rule bg-bg p-4 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-[3px] hover:border-accent hover:shadow-brand-2">
                      {img && (
                        <span className="relative isolate h-[76px] w-[76px] shrink-0 overflow-hidden rounded-[10px]" aria-hidden="true">
                          <CoverImage url={img} alt="" sizes="96px" />
                        </span>
                      )}
                      <span className="min-w-0">
                        <b className="block font-heading text-[18px] font-bold leading-[1.15] text-ink"><E p={`services.items.${r.index}.t`}>{r.t}</E></b>
                        {r.tag && <small className="mt-1.5 inline-block rounded-full bg-bgSoft px-2.5 py-0.5 text-[12px] font-semibold text-ink">{r.tag}</small>}
                      </span>
                      <ArrowRight size={20} weight="bold" className="ml-auto shrink-0 text-accent transition-transform duration-300 group-hover:translate-x-[3px]" aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
