'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacServiceDetail — the body of one per-service page (/services/<slug>), blocks 4–12 of
// service-page-spec.md §3, in the approved HVAC language. Every block renders ONE service's own
// content and is omitted when its data is absent (D5); no block is a site-wide section, so no two
// service pages share a body.
//
// Visual upgrade (Xander, 2026-11-20, canvas "HVAC template visual upgrade", Service page board):
// no drawn graphics (the ring per sign and the map shape behind the areas are gone), type, space,
// rules and surfaces instead. With the fields he approved the same day, each shown only when the
// content has it:
//   Our work                  job photos tagged to this service, each with the client's caption and
//                             the job's town; a job with a before photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes, numbered under a heavy rule
//   What affects the price    the client's own answer (Q5), id="pricing" for the header's jump link
//   Signs it's time to call   typicalJobs[] + page.signNotes on the navy band, beside the phone
//   What to expect            page.expect; else the client's own typical visit (never both)
//   Areas we serve            the service's own towns, beside "{Service} in nearby towns"
//   Common questions          tagged customer questions, then page.faq, numbered
//   What customers say        EVERY review tagged to this service, with town, source and date
//   Related services          2–3 sibling services that have pages, same tag first
// "Starting at" and "Ask for a quote" are in HvacServiceHeader. Block 13 is the vertical's own final
// CTA, which wirePages gives the same serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. Headings were approved word
// for word on 2026-11-10 to 2026-11-12, "What customers say" on 2026-11-20.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight, MapPin, Phone, Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { BeforeAfter, ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink } from '@/lib/ReviewCardLink';
import { AREA_WORDS, nearbyTownLinks, priceFactors } from '@/lib/townLinks';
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
  id: 'hvac-service-detail',
  category: 'services',
  label: 'HVAC / Service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 ("What customers say": 2026-11-20). */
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

const WRAP = 'mx-auto max-w-[1120px] px-5 sm:px-6';
const H2 = 'font-heading text-[30px] font-semibold leading-[1.04] text-ink lg:text-[42px]';
const NUM = 'font-heading font-semibold leading-none tabular-nums';

/** The short accent bar over each heading (the section's eyebrow, with no words). */
const Cap = ({ onInk = false }: { onInk?: boolean }) => (
  <span className={`accent-bar mb-4 block !h-[3px] !w-[34px] ${onInk ? 'opacity-90' : ''}`} aria-hidden="true" />
);

/** A two-digit index, "01". */
const two = (k: number) => String(k + 1).padStart(2, '0');

/** One review: stars only when it has its own rating, the words, the name, its town, source and date. */
function Review({ r, featured }: { r: ServiceReview; featured: boolean }) {
  return (
    <figure
      className={`shadow-brand-1 relative m-0 flex flex-col overflow-hidden rounded-[14px] border border-rule bg-bg ${
        featured ? 'p-7 lg:p-11' : 'p-6 lg:p-7'
      }`}
    >
      {featured && <span className="accent-bar absolute inset-x-0 top-0 !h-1 !w-auto !rounded-none" aria-hidden="true" />}
      {featured && (
        <span className="font-heading text-[88px] font-semibold leading-[0.6] text-[color:var(--accent-2-soft)]" aria-hidden="true">
          &ldquo;
        </span>
      )}
      {r.stars && (
        <div className={`tracking-[2px] text-[color:var(--star)] ${featured ? 'mt-4 text-[15px]' : 'text-[14px]'}`} aria-hidden="true">
          {'★'.repeat(r.stars)}
        </div>
      )}
      <blockquote
        className={`mt-3 text-ink ${featured ? 'text-[clamp(19px,1.9vw,24px)] font-medium leading-[1.5]' : 'text-[15.5px] leading-[1.6]'}`}
      >
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption
        className={`flex items-center gap-3.5 ${featured ? 'mt-7 border-t border-rule pt-[22px]' : 'mt-4'}`}
      >
        {featured && r.a && (
          <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-[10px] bg-inkPanel font-heading text-[19px] font-semibold text-onInk" aria-hidden="true">
            {r.a.charAt(0)}
          </span>
        )}
        <span className="min-w-0 text-[13.5px] leading-[1.35] text-inkSoft">
          {r.a && <b className={`block font-semibold text-ink ${featured ? 'text-[15.5px]' : 'text-[14px]'}`}><E p={`${r.path}.a`}>{r.a}</E></b>}
          {r.r && <span className="block">{r.r}</span>}
          <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-1' : ''} link="text-[color:var(--accent-2)]" />
        </span>
      </figcaption>
      {/* The card is already `relative`, so its link fills it. */}
      <ReviewCardLink review={r} className={`text-[color:var(--accent-2)] ${featured ? 'mt-5 text-[14px]' : 'mt-3 text-[13.5px]'}`} />
    </figure>
  );
}

export default function HvacServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const W = SERVICE_PAGE_WORDS;
  const U = SERVICE_UPGRADE_WORDS;
  const { brand } = content;
  const n = s.index;
  const city = primaryCity(content);
  // Every job photo's alt is the page's own heading, "{service} in {city}": facts, never a guess.
  const headline = city ? `${s.t} in ${city}` : s.t;
  const work = ourWorkPhotos(content, s);
  const detail = serviceDetail(s);
  const about = aboutParagraphs(s);
  const facts = serviceFacts(content, s, { howLong: U.howLong, areas: W.areas, brands: W.brands });
  const included = listWithNotes(s, 'included');
  const prices = priceFactors(s);
  const signs = listWithNotes(s, 'typicalJobs');
  const expect = expectSteps(s);
  const areas = serviceList(s, 'areas');
  const nearby = nearbyTownLinks(content, s.slug);
  const questions = serviceQuestions(content, s);
  const { reviews } = serviceProof(content, s);
  const related = relatedServices(content, s);
  const [featured, ...rest] = reviews;

  return (
    <>
      {work.length > 0 && (
        <section className="rv bg-bg pb-6 pt-14 lg:pt-24">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{U.ourWork}</h2>
            <div className="mt-7">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame="rounded-[14px] bg-bgSoft"
                slide={(k) => {
                  const ph = work[k];
                  const photo = 'shadow-brand-2 overflow-hidden rounded-[14px] bg-bgSoft aspect-[3/2] lg:aspect-[16/8]';
                  return (
                    <figure className="m-0">
                      {ph.before ? (
                        <BeforeAfter
                          before={{ url: ph.before.url, alt: headline }}
                          after={{ url: ph.url, alt: headline }}
                          sizes="(min-width: 1120px) 536px, 50vw"
                          className={photo}
                        />
                      ) : (
                        <div className={`relative isolate ${photo}`}>
                          <CoverImage url={ph.url} alt={headline} sizes="(min-width: 1120px) 1072px, 100vw" />
                        </div>
                      )}
                      {(ph.caption || ph.town) && (
                        <figcaption className="mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[15px]">
                          {ph.caption && <b className="font-semibold text-ink"><E p={`${ph.path}.caption`}>{ph.caption}</E></b>}
                          {ph.town && (
                            <span className="flex items-center gap-1.5 font-semibold text-inkSoft">
                              <MapPin size={14} weight="fill" className="text-accent" aria-hidden="true" />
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
          <div className={`${WRAP} grid items-start gap-10 lg:gap-[72px] ${(detail || about.length) && facts.length ? 'lg:grid-cols-[1.5fr_1fr]' : ''}`}>
            {(detail || about.length > 0) && (
              <div>
                <Cap />
                <h2 className={H2}>
                  {U.about} <E p={`services.items.${n}.t`}>{s.t}</E>
                </h2>
                {detail && (
                  <p className="mt-5 max-w-[60ch] text-[clamp(17.5px,1.6vw,20px)] font-medium leading-[1.6] text-ink">
                    <E p={detail.path}>{detail.text}</E>
                  </p>
                )}
                {about.map((p) => (
                  <p key={p.path} className="mt-4 max-w-[62ch] text-[16.5px] leading-[1.7] text-inkSoft">
                    <E p={p.path}>{p.text}</E>
                  </p>
                ))}
              </div>
            )}
            {facts.length > 0 && (
              <aside className="shadow-brand-1 overflow-hidden rounded-[14px] border border-rule bg-bg lg:mt-[22px]">
                <span className="accent-bar block !h-1 !w-auto !rounded-none" aria-hidden="true" />
                <div className="p-6 lg:p-7">
                  <h2 className="font-heading text-[23px] font-semibold leading-[1.1] text-ink">{U.facts}</h2>
                  <dl className="mt-1">
                    {facts.map((f) => (
                      <div key={f.label} className="mt-4 border-t border-rule pt-4">
                        <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-inkSoft">{f.label}</dt>
                        <dd className="mt-1.5 font-heading text-[18px] font-semibold leading-[1.35] text-ink">
                          {f.values.map((v, j) => (
                            <span key={v.path}>{j > 0 && ', '}<E p={v.path}>{v.text}</E></span>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </aside>
            )}
          </div>
        </section>
      )}

      {included.length > 0 && (
        <section className="rv bg-bgSoft py-16 lg:py-24">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.included}</h2>
            <ul className="rv-stagger mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((x, k) => (
                <li key={x.path} className="border-t-2 border-ink pb-7 pt-6">
                  <span className={`${NUM} text-[30px] text-accent`} aria-hidden="true">{two(k)}</span>
                  <b className="mt-3.5 block font-heading text-[22px] font-semibold leading-[1.15] text-ink"><E p={x.path}>{x.text}</E></b>
                  {x.note && <span className="mt-2 block text-[15.5px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* What affects the price: the client's own answer to Q5, word for word; hidden when they gave none. */}
      {prices.length > 0 && (
        <section id="pricing" className="rv scroll-mt-20 bg-bg py-16 lg:py-24">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap />
              <h2 className={H2}>{AREA_WORDS.priceFactors}</h2>
            </div>
            <ul className="border-t-2 border-ink">
              {prices.map((x) => (
                <li key={x.path} className="flex items-start gap-4 border-b border-rule py-[18px] text-[17px] font-semibold leading-[1.5] text-ink">
                  <span className="mt-[9px] h-[9px] w-[9px] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <E p={x.path}>{x.text}</E>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {signs.length > 0 && (
        <section className="rv bg-inkPanel py-16 text-onInk lg:py-24">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap onInk />
              <h2 className="font-heading text-[32px] font-semibold leading-[1.04] text-onInk lg:text-[50px]">{W.signs}</h2>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[10px] bg-accent px-[22px] py-[13px] font-heading text-[19px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105"
                >
                  <Phone size={18} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
            <ul className="border-t border-ruleInk">
              {signs.map((x) => (
                <li key={x.path} className="flex items-start gap-[18px] border-b border-ruleInk py-[22px]">
                  <span className="mt-[9px] h-2.5 w-2.5 shrink-0 rounded-full bg-[color:var(--accent-on-ink,var(--accent))]" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-heading text-[21px] font-semibold leading-[1.2] text-onInk"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[15.5px] leading-[1.6] text-onInkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {expect.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-24">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.expect}</h2>
            <ol className="mt-10 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {expect.map((x, k) => (
                <li key={x.path} className="flex items-start gap-5">
                  <span className={`${NUM} text-[56px] text-accent lg:text-[64px]`} aria-hidden="true">{k + 1}</span>
                  <span className="pt-2 text-[17px] font-medium leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <section className="rv bg-[color:var(--accent-2-soft)] py-14 lg:py-[88px]">
          <div className={`${WRAP} grid items-start gap-10 ${areas.length && nearby.length ? 'lg:grid-cols-[1fr_1.3fr] lg:gap-[72px]' : ''}`}>
            {areas.length > 0 && (
              <div>
                <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
                  <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
                  {W.areasEyebrow}
                </div>
                <h2 className={`mt-4 flex items-center gap-3 ${H2}`}>
                  <MapPin size={28} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
                  {W.areas}
                </h2>
                <ul className="mt-6 flex flex-wrap gap-2.5">
                  {areas.map((x) => (
                    <li key={x.i} className="rounded-[9px] border border-rule bg-bg px-[14px] py-[9px] text-[14.5px] font-bold text-ink">
                      <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nearby.length > 0 && (
              <div>
                <h2 className="font-heading text-[24px] font-semibold leading-[1.1] text-ink lg:text-[32px]">{AREA_WORDS.nearbyTowns(s.t)}</h2>
                <ul className="mt-4 border-t-2 border-ink">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className="group flex items-center justify-between gap-4 border-b border-rule px-1 py-[18px] font-heading text-[19px] font-semibold leading-[1.25] text-ink transition-colors hover:text-[color:var(--accent-2)]">
                        {AREA_WORDS.inTown(s.t, t.town)}
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] border-[1.5px] border-rule transition-colors group-hover:border-[color:var(--accent-2)]" aria-hidden="true">
                          <ArrowRight size={16} weight="bold" />
                        </span>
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
        <section id="questions" className="rv scroll-mt-20 bg-bg py-16 lg:py-24">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap />
              <h2 className={H2}>{W.questions}</h2>
            </div>
            <div className="border-t-2 border-ink">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-center gap-[18px] py-5 [&::-webkit-details-marker]:hidden">
                    <span className={`${NUM} w-[34px] shrink-0 text-[17px] text-inkSoft`} aria-hidden="true">{two(k)}</span>
                    <span className="flex-1 text-[17px] font-bold leading-[1.35] text-ink transition-colors group-open:text-accent">
                      <E p={`${f.path}.q`}>{f.q}</E>
                    </span>
                    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[8px] border-[1.5px] border-rule text-ink transition-[transform,background-color,border-color,color] duration-300 group-open:rotate-45 group-open:border-accent group-open:bg-accent group-open:text-accentFg" aria-hidden="true">
                      <Plus size={16} weight="bold" />
                    </span>
                  </summary>
                  <p className="max-w-[62ch] pb-[22px] pl-[52px] pr-[52px] text-[15.5px] leading-[1.7] text-inkSoft">
                    <E p={`${f.path}.a`}>{f.a}</E>
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {featured && (
        <section className="rv bg-bg pb-16 lg:pb-24">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.reviews}</h2>
            <ProfileReviewsLink extensions={content.extensions} className="mt-3 text-[14px] text-[color:var(--accent-2)]" />
            {/* One review: one wide card. Two: side by side. More: the first featured, the rest beside it. */}
            <div
              className={`mt-8 grid gap-6 ${
                rest.length === 0 ? '' : rest.length === 1 ? 'lg:grid-cols-2' : 'lg:grid-cols-[1.5fr_1fr]'
              }`}
            >
              <Review r={featured} featured={rest.length !== 1} />
              {rest.length === 1 && <Review r={rest[0]} featured={false} />}
              {rest.length > 1 && (
                <div className="grid gap-6">
                  {rest.map((r) => <Review key={r.path} r={r} featured={false} />)}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bgSoft py-14 lg:py-[88px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-8 grid max-w-[860px] gap-5 sm:grid-cols-2">
              {related.map((r) => {
                const img = (r.item.image as { url?: string } | undefined)?.url;
                return (
                  <li key={r.slug}>
                    <a href={r.href!} className="group shadow-brand-1 flex h-full items-stretch overflow-hidden rounded-[14px] border border-rule bg-bg transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-[3px] hover:border-[color:var(--accent-2)] hover:shadow-brand-2">
                      {img && (
                        <span className="relative isolate w-[112px] shrink-0 overflow-hidden bg-inkPanel sm:w-[132px]" aria-hidden="true">
                          <CoverImage url={img} alt="" sizes="132px" />
                        </span>
                      )}
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-3.5 px-5 py-5">
                        <span className="min-w-0">
                          <b className="block font-heading text-[20px] font-semibold leading-[1.12] text-ink"><E p={`services.items.${r.index}.t`}>{r.t}</E></b>
                          {r.tag && <small className="mt-2 block text-[11.5px] font-bold uppercase tracking-[0.14em] text-accent">{r.tag}</small>}
                        </span>
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] border-[1.5px] border-rule text-ink transition-colors group-hover:border-[color:var(--accent-2)] group-hover:text-[color:var(--accent-2)]" aria-hidden="true">
                          <ArrowRight size={16} weight="bold" />
                        </span>
                      </span>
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
