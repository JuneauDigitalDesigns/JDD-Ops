'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashServiceDetail — the body of one per-service page (/services/<slug>), blocks 4 to 12 of
// service-page-spec.md §3, in the approved pressure washing look (Xander 2026-11-18). Every block
// renders ONE service's own content and is omitted when its data is absent (D5); no block is a
// site-wide section, so no two service pages share a body.
//
// Visual upgrade (Xander, 2026-11-26, canvas "Pressure washing template visual upgrade", Service
// page board): no clean line (the bars over the headings are straight, Q2) and no ring per sign.
// With the fields he approved on 2026-11-20, each only when the content has it:
//   Our work                  job photos tagged to this service, each with the client's caption and
//                             the job's town; a job with a before photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes   (the items the client ticked)
//   What affects the price    the client's own answer (Q5), id="pricing" (lib/TownPage.tsx)
//   Signs it's time to call   typicalJobs[] + page.signNotes    (a LIGHT card: the closing call to
//                                                               action is this page's one dark band)
//   What to expect            page.expect; else the client's own typical visit (never both)
//   Areas we serve            the service's own towns beside "{Service} in nearby towns", one band
//   Common questions          tagged customer questions, then page.faq (3 to 5)
//   What customers say        EVERY review tagged to this service, each card linked to its review,
//                             with town, source and date, and the link to all of the reviews
//   Related services          2 to 3 sibling services that have pages, same tag first
// "Starting at" and "Ask for a quote" are in WashServiceHeader. Block 13 is WashFinalCta, which
// wirePages gives the same serviceSlug, so its form opens with the service.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. The headings are the shared
// service page wording, approved word for word on 2026-11-10, "What customers say" on 2026-11-20.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Check, MapPin, Plus, ArrowRight, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { BeforeAfter, ReviewDetails, ServicePriceFactors, type ServiceBlockLook } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { AREA_WORDS, nearbyTownLinks } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { WorkCarousel } from '@/lib/PhotoCarousel';
import {
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions, type ServiceReview,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, expectSteps, listWithNotes, ourWorkPhotos, serviceDetail, serviceFacts,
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

/** Approved word for word, 2026-11-10 (the same words as every trade's service page; "What customers say": 2026-11-20). */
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
  reviews: 'What customers say',
} as const;

/** The straight lime bar that caps every heading (Q2: no slant). */
const Cap = ({ center = false }: { center?: boolean }) => (
  <span className={`mb-[18px] block h-1 w-11 bg-[color:var(--accent-2)] ${center ? 'mx-auto' : ''}`} aria-hidden="true" />
);

const WRAP = 'mx-auto max-w-[1120px] px-5 sm:px-6';
const H2 = 'font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[38px]';
const CHIP = 'flex items-center gap-[7px] rounded-full border border-rule bg-bg px-4 py-[9px] text-[14.5px] font-semibold text-ink';

/** How this trade draws the shared "What affects the price" block (lib/TownPage.tsx; approved 2026-11-12). */
const blockLook = (band: string): ServiceBlockLook => ({
  cap: <Cap />,
  h2: H2,
  band,
  card: 'shadow-brand-1 rounded-[12px] border border-rule bg-bg',
  link: 'text-accent',
});

/** One review as a white card: its stars, the words, the name, town, source and date, and its link. */
function ReviewCard({ r }: { r: ServiceReview }) {
  return (
    <figure className={`shadow-brand-1 m-0 flex flex-col rounded-[14px] border border-rule bg-bg p-6 lg:p-7 ${linkedCard(r)}`}>
      {r.stars && <div className="tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(r.stars)}</div>}
      <blockquote className="mt-3.5 flex-1 text-[16px] leading-[1.6] text-ink">
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className="mt-[22px] flex items-center gap-3 border-t border-rule pt-[18px]">
        <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-accent font-heading text-[17px] font-bold text-accentFg" aria-hidden="true">
          {(r.a || '?').trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 text-[13px] leading-[1.45] text-inkSoft">
          {r.a && <b className="block text-[15px] font-semibold text-ink"><E p={`${r.path}.a`}>{r.a}</E></b>}
          {r.r && <span className="block">{r.r}</span>}
          <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-0.5' : ''} link="text-accent" />
        </span>
      </figcaption>
      <ReviewCardLink review={r} className="mt-3 text-[13.5px] text-accent" />
    </figure>
  );
}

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
  const detail = serviceDetail(s);
  const about = aboutParagraphs(s);
  const facts = serviceFacts(content, s, { howLong: U.howLong, areas: W.areas, brands: W.brands });
  const included = listWithNotes(s, 'included');
  const signs = listWithNotes(s, 'typicalJobs');
  const expect = expectSteps(s);
  const areas = serviceList(s, 'areas');
  const nearby = nearbyTownLinks(content, s.slug);
  const questions = serviceQuestions(content, s);
  const { reviews } = serviceProof(content, s);
  const related = relatedServices(content, s);

  return (
    <>
      {work.length > 0 && (
        <section className="rv bg-bg pb-4 pt-14 lg:pt-20">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{U.ourWork}</h2>
            <div className="mt-7">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame="shadow-brand-2 rounded-[14px] bg-bgSoft"
                slide={(k) => {
                  const ph = work[k];
                  const box = 'shadow-brand-2 overflow-hidden rounded-[14px] bg-bgSoft aspect-[3/2] lg:aspect-[16/9]';
                  return (
                    <figure className="m-0">
                      {ph.before ? (
                        <BeforeAfter
                          before={{ url: ph.before.url, alt: headline }}
                          after={{ url: ph.url, alt: headline }}
                          sizes="(min-width: 1120px) 536px, 50vw"
                          className={box}
                        />
                      ) : (
                        <div className={`relative isolate ${box}`}>
                          <CoverImage url={ph.url} alt={headline} sizes="(min-width: 1120px) 1072px, 100vw" />
                        </div>
                      )}
                      {(ph.caption || ph.town) && (
                        <figcaption className="mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[15px]">
                          {ph.caption && <b className="font-semibold text-ink"><E p={`${ph.path}.caption`}>{ph.caption}</E></b>}
                          {ph.town && (
                            <span className="flex items-center gap-1.5 font-semibold text-inkSoft">
                              <MapPin size={15} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
                              {ph.town}
                            </span>
                          )}
                        </figcaption>
                      )}
                    </figure>
                  );
                }}
              />
            </div>
          </div>
        </section>
      )}

      {(detail || about.length > 0 || facts.length > 0) && (
        <section className="rv bg-bg py-14 lg:py-20">
          <div className={`${WRAP} grid items-start gap-10 lg:gap-14 ${(detail || about.length) && facts.length ? 'lg:grid-cols-[1.6fr_1fr]' : ''}`}>
            {(detail || about.length > 0) && (
              <div>
                <Cap />
                <h2 className={H2}>
                  {U.about} <E p={`services.items.${n}.t`}>{s.t}</E>
                </h2>
                {detail && (
                  <p className="mt-5 max-w-[58ch] border-l-4 border-accent pl-5 text-[clamp(17.5px,1.6vw,19.5px)] font-semibold leading-[1.6] text-ink">
                    <E p={detail.path}>{detail.text}</E>
                  </p>
                )}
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
          <div className={WRAP}>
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

      {/* Light by decision (Xander 2026-11-18): the closing call to action is the one dark band.
          No ring per sign (visual upgrade, 2026-11-26): a straight accent rule tops each one. */}
      {signs.length > 0 && (
        <section className="rv bg-bg py-14 lg:py-20">
          <div className={WRAP}>
            <div className="shadow-brand-1 rounded-[16px] border border-rule bg-bg p-7 lg:p-12">
              <Cap />
              <h2 className={H2}>{W.signs}</h2>
              <ul className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {signs.map((x) => (
                  <li key={x.path} className="rounded-[12px] border border-rule border-t-[3px] border-t-accent bg-bgSoft p-5">
                    <b className="block text-[16px] font-semibold leading-[1.4] text-ink"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1 block text-[14.5px] leading-[1.55] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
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
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.expect}</h2>
            <ol className="mt-8 grid border-t border-rule sm:grid-cols-2 lg:grid-cols-3">
              {expect.map((x, k) => (
                <li key={x.path} className={`pt-6 sm:pr-6 ${k ? 'max-sm:mt-6 max-sm:border-t max-sm:border-rule sm:border-l sm:border-rule sm:pl-6' : ''}`}>
                  <span className="block font-heading text-[32px] font-bold leading-none text-accent" aria-hidden="true">{k + 1}</span>
                  <span className="mt-3 block text-[16.5px] leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <section className="rv border-t border-rule bg-bgSoft py-14 lg:py-[72px]">
          <div className={`${WRAP} grid items-start gap-10 ${areas.length && nearby.length ? 'lg:grid-cols-2 lg:gap-14' : ''}`}>
            {areas.length > 0 && (
              <div>
                <Cap />
                <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-accent">{W.areasEyebrow}</p>
                <h2 className={`mt-3 ${H2}`}>{W.areas}</h2>
                <ul className="mt-6 flex flex-wrap gap-2.5">
                  {areas.map((x) => (
                    <li key={x.i} className={CHIP}>
                      <MapPin size={14} weight="fill" className="text-accent" aria-hidden="true" />
                      <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                    </li>
                  ))}
                </ul>
                {brand.phoneHref && (
                  <a href={brand.phoneHref} className="mt-5 inline-flex items-center gap-2 font-heading text-[20px] font-bold text-accent">
                    <E p="brand.phone">{brand.phone}</E>
                  </a>
                )}
              </div>
            )}
            {nearby.length > 0 && (
              // Beside the areas, its heading lines up with "Areas we serve" (under the eyebrow).
              <div className={areas.length ? 'lg:pt-[33px]' : ''}>
                <Cap />
                <h2 className={H2}>{AREA_WORDS.nearbyTowns(s.t)}</h2>
                <ul className="mt-6 flex flex-wrap gap-2.5">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className={`${CHIP} border-accent text-accent transition-colors hover:bg-bgSoft`}>
                        {AREA_WORDS.inTown(s.t, t.town)}
                        <ArrowRight size={15} weight="bold" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {questions.length > 0 && (
        <section id="questions" className="rv scroll-mt-20 bg-bg py-14 lg:py-20">
          <div className={WRAP}>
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

      {reviews.length > 0 && (
        <section className="rv bg-bgSoft py-16 lg:py-[88px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.reviews}</h2>
            <ProfileReviewsLink extensions={content.extensions} className="text-[14px] text-accent" wrap="mt-3" />
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {reviews.map((r) => <ReviewCard key={r.path} r={r} />)}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[88px]">
          <div className={WRAP}>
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
