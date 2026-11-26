'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailServiceDetail — the body of one per-service page (/services/<slug>), blocks 4–12 of
// service-page-spec.md §3, in the approved Car Detailing language: dark glass panels, hairline rows
// and the accent for the marks. Every block renders ONE service's own content and is omitted when
// its data is absent (D5); no block is a site-wide section, so no two service pages share a body.
//
// Visual upgrade (Xander, 2026-11-26, canvas "Car detailing template visual upgrade", Service page
// board): no drawn graphics (the concentric-ring watermark behind the towns and the ring per sign
// are gone), and the bars and marks are SOLID accent, never a fading gold (Q2: "it should go with
// the color palettes"). With the fields he approved on 2026-11-20, each only when the content has it:
//   Our work                  job photos tagged to this service, each with the client's caption and
//                             the job's town; a job with a before photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes, glass cards with an accent-ringed tick
//   What affects the price    the client's own answer (Q5) as hairline rows, id="pricing"
//   Signs it's time to call   typicalJobs[] + page.signNotes on the darker panel, accent markers
//   What to expect            page.expect; else the client's own typical visit (never both)
//   Areas we serve            the service's own towns as the dotted run, beside "{Service} in nearby
//                             towns", one soft band
//   Common questions          tagged customer questions, then page.faq, hairline rows on the slate
//   What customers say        EVERY review tagged to this service, each card linked to its review,
//                             and the link to all of the business's reviews (lib/ReviewCardLink)
//   Related services          2–3 sibling services that have pages, as the home's package cards
//                             with their photos (an icon badge when a service has none)
// "Starting at" and "Ask for a quote" are in DetailServiceHeader. Block 13 is DetailFinalCta, the
// template's one light band, which wirePages gives the same serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. Headings were approved word
// for word on 2026-11-10 to 2026-11-12, "What customers say" on 2026-11-20.
//
// Every colour is a palette token: glass is ink at 4% with a 9% hairline, the signs band is
// ink-panel, the questions band is bg mixed toward ink, the marks are the accent.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight, Check, MapPin, Phone, Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { BeforeAfter, ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { AREA_WORDS, nearbyTownLinks, priceFactors } from '@/lib/townLinks';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { CoverImage } from '@/lib/CoverImage';
import { WorkCarousel } from '@/lib/PhotoCarousel';
import {
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions, type ServiceReview,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, expectSteps, listWithNotes, ourWorkPhotos, serviceDetail, serviceFacts,
} from '@/lib/servicePage';

export const meta = {
  id: 'detail-service-detail',
  category: 'services',
  label: 'Car Detailing / Service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/icons', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 ("Service area" and "starting at" are this template's own; "What customers say": 2026-11-20). */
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
  priceNote: 'starting at',
  reviews: 'What customers say',
} as const;

/** Glass: ink at 4% over the ground, with a 9% ink hairline (DetailServices' package cards). */
const GLASS = 'border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)]';
const HAIR = 'border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)]';
const WRAP = 'mx-auto max-w-[1120px] px-5 sm:px-6';
const H2 = 'font-heading text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink';
/** The short solid accent bar over each heading (Q2: no fade). */
const Cap = ({ center = false }: { center?: boolean }) => (
  <span className={`mb-4 block h-[3px] w-7 rounded-sm bg-accent ${center ? 'mx-auto' : ''}`} aria-hidden="true" />
);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** One review as a glass card: its stars, the words, the name, town, source and date, and its link. */
function ReviewCard({ r }: { r: ServiceReview }) {
  return (
    <figure className={`m-0 flex flex-col rounded-[12px] p-6 sm:p-7 ${GLASS} ${linkedCard(r)}`}>
      {r.stars && <div className="text-[16px] tracking-[3px] text-accent" aria-hidden="true">{'★'.repeat(r.stars)}</div>}
      <blockquote className="mt-3.5 flex-1 font-heading text-[18px] font-medium leading-[1.55] tracking-[-0.012em] text-ink sm:text-[19px]">
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className={`mt-5 flex items-center gap-[13px] border-t pt-[18px] ${HAIR}`}>
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-heading text-[17px] font-extrabold text-accent"
          style={{ background: 'color-mix(in srgb, var(--accent) 18%, var(--bg))' }}
          aria-hidden="true"
        >
          {(r.a || '?').trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 text-[13px] leading-[1.45] text-inkSoft">
          {r.a && <b className="block text-[15px] font-semibold leading-[1.25] text-ink"><E p={`${r.path}.a`}>{r.a}</E></b>}
          {r.r && <span className="block">{r.r}</span>}
          <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-0.5' : ''} link="text-accent" />
        </span>
      </figcaption>
      <ReviewCardLink review={r} className="mt-4 text-[13px] text-accent" />
    </figure>
  );
}

export default function DetailServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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

  return (
    <>
      {work.length > 0 && (
        <section className="rv bg-bg pb-6 pt-14 lg:pt-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{U.ourWork}</h2>
            <div className="mt-7">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame={`rounded-[12px] ${GLASS}`}
                slide={(k) => {
                  const ph = work[k];
                  const box = `overflow-hidden rounded-[12px] ${GLASS} aspect-[3/2] lg:aspect-[16/8]`;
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
                          {ph.caption && <b className="font-bold text-ink"><E p={`${ph.path}.caption`}>{ph.caption}</E></b>}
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
        <section className="rv bg-bg py-14 lg:py-[96px]">
          <div className={`${WRAP} grid items-start gap-10 lg:gap-[72px] ${(detail || about.length) && facts.length ? 'lg:grid-cols-[1.5fr_1fr]' : ''}`}>
            {(detail || about.length > 0) && (
              <div>
                <Cap />
                <h2 className={H2}>
                  {U.about} <E p={`services.items.${n}.t`}>{s.t}</E>
                </h2>
                {detail && (
                  <p className="mt-[22px] max-w-[58ch] text-[clamp(17.5px,1.6vw,20px)] font-semibold leading-[1.6] text-ink">
                    <E p={detail.path}>{detail.text}</E>
                  </p>
                )}
                {about.map((p) => (
                  <p key={p.path} className="mt-4 max-w-[62ch] text-[16.5px] leading-[1.75] text-inkSoft">
                    <E p={p.path}>{p.text}</E>
                  </p>
                ))}
              </div>
            )}
            {facts.length > 0 && (
              <aside className={`relative overflow-hidden rounded-[12px] p-6 sm:p-7 lg:mt-[22px] ${GLASS}`}>
                <span className="absolute inset-x-0 top-0 h-[3px] bg-accent" aria-hidden="true" />
                <h2 className="font-heading text-[21px] font-extrabold leading-[1.15] tracking-[-0.016em] text-ink">{U.facts}</h2>
                <dl className="mt-1">
                  {facts.map((f, k) => (
                    <div key={f.label} className={k ? `mt-4 border-t pt-4 ${HAIR}` : 'mt-4'}>
                      <dt className="text-[11px] font-bold uppercase leading-none tracking-[0.16em] text-accent">{f.label}</dt>
                      <dd className="mt-2 font-heading text-[17.5px] font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">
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
        <section className="rv border-t border-rule bg-bgSoft py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.included}</h2>
            <ul className="rv-stagger mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((x) => (
                <li key={x.path} className={`rounded-[12px] px-6 py-[22px] ${GLASS}`}>
                  <span className="grid h-[34px] w-[34px] place-items-center rounded-full text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" aria-hidden="true">
                    <Check size={16} weight="bold" />
                  </span>
                  <b className="mt-3.5 block font-heading text-[19px] font-extrabold leading-[1.25] tracking-[-0.016em] text-ink"><E p={x.path}>{x.text}</E></b>
                  {x.note && <span className="mt-1.5 block text-[15px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* What affects the price: the client's own answer to Q5, word for word; hidden when they gave none. */}
      {prices.length > 0 && (
        <section id="pricing" className="rv scroll-mt-20 bg-bg py-16 lg:py-[104px]">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap />
              <h2 className={H2}>{AREA_WORDS.priceFactors}</h2>
            </div>
            <ul className="border-t border-rule">
              {prices.map((x) => (
                <li key={x.path} className="flex items-center gap-3.5 border-b border-rule py-[18px] text-[17px] font-bold leading-[1.45] text-ink">
                  <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <E p={x.path}>{x.text}</E>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {signs.length > 0 && (
        <section className="rv border-y border-rule bg-inkPanel py-16 text-onInk lg:py-[104px]">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap />
              <h2 className="font-heading text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-onInk">{W.signs}</h2>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-7 inline-flex w-full items-center justify-center gap-[10px] rounded-[8px] bg-accent px-[22px] py-[14px] font-heading text-[18px] font-extrabold tracking-[-0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:w-auto"
                  style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
                >
                  <Phone size={18} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
            <ul className="flex flex-col gap-3">
              {signs.map((x) => (
                <li
                  key={x.path}
                  className="flex items-start gap-4 rounded-[12px] border border-ruleInk bg-[color:color-mix(in_srgb,var(--on-ink)_4%,transparent)] px-[22px] py-5"
                >
                  <span className="mt-2 h-[9px] w-[9px] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-heading text-[18px] font-extrabold leading-[1.3] tracking-[-0.012em] text-onInk"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1 block text-[15px] leading-[1.6] text-onInkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {expect.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.expect}</h2>
            <ol className="mt-10 grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
              {expect.map((x, k) => (
                <li key={x.path} className="flex items-start gap-[18px]">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent font-heading text-[20px] font-extrabold text-accentFg" aria-hidden="true">
                    {k + 1}
                  </span>
                  <span className="pt-2 text-[17px] font-semibold leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <section className="rv border-y border-rule bg-bgSoft py-14 lg:py-[100px]">
          <div className={`${WRAP} grid items-start gap-10 ${areas.length && nearby.length ? 'lg:grid-cols-[1fr_1.2fr] lg:gap-[72px]' : ''}`}>
            {areas.length > 0 && (
              <div>
                <Cap />
                <h2 className={H2}>{W.areas}</h2>
                <ul className="mt-6 flex flex-wrap items-center gap-y-2.5 max-sm:gap-x-5">
                  {areas.map((x, k) => (
                    <li key={x.i} className="flex items-center">
                      {k > 0 && <span className="mx-3.5 h-[5px] w-[5px] shrink-0 rounded-full bg-accent max-sm:hidden" aria-hidden="true" />}
                      <span className="text-[15px] font-semibold leading-none text-inkSoft">
                        <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nearby.length > 0 && (
              <div>
                <h2 className="font-heading text-[clamp(24px,2.6vw,32px)] font-extrabold leading-[1.08] tracking-[-0.018em] text-ink">{AREA_WORDS.nearbyTowns(s.t)}</h2>
                <ul className="mt-[22px] flex flex-col gap-2.5">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className={`group flex items-center justify-between gap-4 rounded-[12px] px-5 py-4 font-heading text-[17px] font-extrabold leading-[1.25] tracking-[-0.01em] text-ink transition-colors hover:text-accent ${GLASS}`}>
                        {AREA_WORDS.inTown(s.t, t.town)}
                        <ArrowRight size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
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
        <section
          id="questions"
          className="rv scroll-mt-20 py-16 lg:py-[104px]"
          style={{ background: 'color-mix(in srgb, var(--bg) 93%, var(--ink))' }}
        >
          <div className={WRAP}>
            <div className="mx-auto max-w-[620px] text-center">
              <Cap center />
              <h2 className={H2}>{W.questions}</h2>
            </div>
            <div className="mx-auto mt-10 max-w-[820px] border-t border-rule">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-[18px] px-1 py-6 text-[17px] font-bold leading-[1.3] text-ink transition-colors duration-200 hover:text-accent group-open:text-accent [&::-webkit-details-marker]:hidden">
                    <E p={`${f.path}.q`}>{f.q}</E>
                    <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[62ch] px-1 pb-[26px] text-[15.5px] leading-[1.75] text-inkSoft">
                    <E p={`${f.path}.a`}>{f.a}</E>
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.reviews}</h2>
            <ProfileReviewsLink extensions={content.extensions} className="text-[14px] text-accent" wrap="mt-3" />
            <div className="mt-9 grid gap-[22px] md:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => <ReviewCard key={r.path} r={r} />)}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv border-t border-rule bg-bg py-16 lg:py-[100px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-8 grid gap-[22px] sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => {
                const img = str((r.item.image as { url?: unknown } | undefined)?.url);
                const from = str(r.item.priceFrom);
                return (
                  <li key={r.slug} className="flex">
                    <a
                      href={r.href!}
                      className={`group flex w-full flex-col overflow-hidden rounded-[12px] transition-[border-color,background-color,transform] duration-300 hover:-translate-y-[3px] hover:border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] ${GLASS}`}
                    >
                      {img ? (
                        <span className="relative isolate block aspect-[16/9] overflow-hidden">
                          <CoverImage url={img} alt="" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                        </span>
                      ) : (
                        <span className="mx-6 mt-6 grid h-11 w-11 place-items-center rounded-full text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]" aria-hidden="true">
                          <Ico icon={serviceIcon(str(r.item.icon) || undefined, r.tag || undefined)} size={20} />
                        </span>
                      )}
                      <span className="flex flex-1 flex-col px-6 pb-5 pt-5">
                        <b className="block font-heading text-[19px] font-extrabold leading-[1.2] tracking-[-0.016em] text-ink">
                          <E p={`services.items.${r.index}.t`}>{r.t}</E>
                        </b>
                        <span className={`mt-auto flex items-end justify-between gap-3 border-t pt-4 ${HAIR} ${img ? 'mt-4' : 'mt-5'}`}>
                          {from ? (
                            <span className="font-heading text-[19px] font-extrabold leading-none tracking-[-0.02em] text-ink">
                              <E p={`services.items.${r.index}.priceFrom`}>{from}</E>
                              <small
                                className="mt-1 block font-sans text-[10.5px] font-semibold uppercase leading-none tracking-[0.16em]"
                                style={{ color: 'color-mix(in srgb, var(--ink-soft) 70%, var(--bg))' }}
                              >
                                {W.priceNote}
                              </small>
                            </span>
                          ) : (
                            <span />
                          )}
                          {r.tag && (
                            <span className="text-[10.5px] font-bold uppercase leading-none tracking-[0.17em] text-accent">
                              <E p={`services.items.${r.index}.tag`}>{r.tag}</E>
                            </span>
                          )}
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
