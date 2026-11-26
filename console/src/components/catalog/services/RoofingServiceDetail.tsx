'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingServiceDetail — the body of one per-service page (/services/<slug>), blocks 4–12 of
// service-page-spec.md §3, in the approved Roofing language: square and structural, 4px/6px
// corners, ruled rows. Every block renders ONE service's own content and is omitted when its data
// is absent (D5); no block is a site-wide section, so no two service pages share a body.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Roofing template visual upgrade", Service page board):
// no drawn graphics (the ring per sign, the pitched-roof watermark behind the areas and the
// hand-drawn chevron are gone). With the fields he approved on 2026-11-20, each only when the content
// has it:
//   Our work                  job photos tagged to this service, each with the client's caption and
//                             the job's town; a job with a before photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes, ruled columns with a square tick
//   What affects the price    the client's own answer (Q5), id="pricing" for the header's jump link
//   Signs it's time to call   typicalJobs[] + page.signNotes on the dark band, square markers
//   What to expect            page.expect; else the client's own typical visit (never both)
//   Areas we serve            the service's own towns, beside "{Service} in nearby towns"
//   Common questions          tagged customer questions, then page.faq, two columns of rows
//   What customers say        EVERY review tagged to this service, as pull quotes
//   Related services          2–3 sibling services that have pages, as the home's numbered rows
// "Starting at" and "Ask for a quote" are in RoofingServiceHeader. Block 13 is RoofingFinalCta,
// which wirePages gives the same serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. Headings were approved word
// for word on 2026-11-10 to 2026-11-12, "What customers say" on 2026-11-20.
//
// Colours are palette tokens: the clay accent marks and links (text-accent is the readable one),
// the amber accent2 marks the dark band and the facts rule, --star the stars.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight, Check, Phone, Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { BeforeAfter, ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { AREA_WORDS, nearbyTownLinks, priceFactors } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { WorkCarousel } from '@/lib/PhotoCarousel';
import {
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions, serviceRefs, type ServiceReview,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, expectSteps, listWithNotes, ourWorkPhotos, serviceDetail, serviceFacts,
} from '@/lib/servicePage';

export const meta = {
  id: 'roofing-service-detail',
  category: 'services',
  label: 'Roofing / Service page body',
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
const H2 = 'font-heading text-[clamp(32px,4vw,50px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink';
/** The short clay tick over each heading (Roofing's eyebrow mark, with no words). */
const Cap = ({ tone = 'bg-accent' }: { tone?: string }) => <span className={`mb-4 block h-[2px] w-[22px] ${tone}`} aria-hidden="true" />;
const pad2 = (k: number) => String(k + 1).padStart(2, '0');

/** One review as a pull quote: the stars it carries, the words, the name, its town, source, date. */
function Quote({ r, lead }: { r: ServiceReview; lead: boolean }) {
  return (
    <figure className={`m-0 border-l-[3px] py-1 ${lead ? 'max-w-[860px] border-accent pl-[30px]' : 'border-rule pl-[26px]'} ${linkedCard(r)}`}>
      {r.stars && (
        <div className={`tracking-[2px] text-[color:var(--star)] ${lead ? 'text-[15px]' : 'text-[14px]'}`} aria-hidden="true">{'★'.repeat(r.stars)}</div>
      )}
      <blockquote
        className={`mt-3 font-heading font-semibold text-ink ${lead ? 'text-[clamp(20px,2.2vw,28px)] leading-[1.42] tracking-[-0.01em]' : 'text-[18px] leading-[1.5]'}`}
      >
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className="mt-4 text-[14px] leading-[1.4] text-inkSoft">
        {r.a && <b className="block font-bold text-ink"><E p={`${r.path}.a`}>{r.a}</E></b>}
        {r.r && <span className="block">{r.r}</span>}
        <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-1' : ''} link="text-accent" />
      </figcaption>
      <ReviewCardLink review={r} className="mt-3 text-[13.5px] text-accent" />
    </figure>
  );
}

export default function RoofingServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
  const [lead, ...rest] = reviews;
  // A related row shows the same numeral its service has on the home's ruled rows.
  const order = serviceRefs(content);
  const numeral = (index: number, item: Record<string, unknown>) => {
    const own = typeof item.n === 'string' ? item.n.trim() : '';
    return own || pad2(order.findIndex((o) => o.index === index));
  };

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
                frame="rounded-[4px_4px_6px_6px] bg-bgSoft"
                slide={(k) => {
                  const ph = work[k];
                  const box = 'shadow-brand-1 overflow-hidden rounded-[4px_4px_6px_6px] bg-bgSoft aspect-[3/2] lg:aspect-[16/8]';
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
                            <span className="flex items-center gap-2 font-bold text-inkSoft">
                              <span className="h-[7px] w-[7px] shrink-0 bg-accent" aria-hidden="true" />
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
                  <p key={p.path} className="mt-4 max-w-[62ch] text-[16.5px] leading-[1.7] text-inkSoft">
                    <E p={p.path}>{p.text}</E>
                  </p>
                ))}
              </div>
            )}
            {facts.length > 0 && (
              <aside className="relative rounded-[0_4px_6px_0] bg-bgSoft px-[26px] pb-7 pt-[26px] lg:mt-[22px] lg:px-8">
                <span className="absolute inset-y-0 left-0 w-1 bg-[color:var(--accent-2)]" aria-hidden="true" />
                <h2 className="font-heading text-[22px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink">{U.facts}</h2>
                <dl className="mt-1">
                  {facts.map((f) => (
                    <div key={f.label} className="mt-4 border-t border-rule pt-4">
                      <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-inkSoft">{f.label}</dt>
                      <dd className="mt-1.5 font-heading text-[18px] font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">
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
        <section className="rv bg-bgSoft py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.included}</h2>
            <ul className="rv-stagger mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((x) => (
                <li key={x.path} className="border-t-2 border-ink pb-7 pt-6">
                  <span className="grid h-[30px] w-[30px] place-items-center rounded-[3px] bg-accent text-accentFg" aria-hidden="true">
                    <Check size={16} weight="bold" />
                  </span>
                  <b className="mt-4 block font-heading text-[21px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink"><E p={x.path}>{x.text}</E></b>
                  {x.note && <span className="mt-2 block text-[15.5px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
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
            <ul className="border-t-2 border-ink">
              {prices.map((x) => (
                <li key={x.path} className="flex items-start gap-4 border-b border-rule py-[19px] text-[17px] font-bold leading-[1.5] text-ink">
                  <span className="mt-[9px] h-[9px] w-[9px] shrink-0 bg-accent" aria-hidden="true" />
                  <E p={x.path}>{x.text}</E>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {signs.length > 0 && (
        <section className="rv bg-inkPanel2 py-16 text-onInk lg:py-[104px]">
          <div className={`${WRAP} grid gap-9 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]`}>
            <div>
              <Cap tone="bg-[color:var(--accent-2)]" />
              <h2 className="font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-onInk">{W.signs}</h2>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center gap-[10px] rounded-[4px] bg-accent px-[22px] py-[14px] font-heading text-[18px] font-extrabold tracking-[-0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
                  style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
                >
                  <Phone size={20} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
            <ul className="border-t border-ruleInk">
              {signs.map((x) => (
                <li key={x.path} className="flex items-start gap-[18px] border-b border-ruleInk py-[22px]">
                  <span className="mt-2 h-2.5 w-2.5 shrink-0 bg-[color:var(--accent-2)]" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-heading text-[21px] font-extrabold leading-[1.2] tracking-[-0.02em] text-onInk"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[15.5px] leading-[1.6] text-onInkSoft"><E p={x.notePath}>{x.note}</E></span>}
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
                  <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[4px] bg-inkPanel2 font-heading text-[24px] font-extrabold text-onInk" aria-hidden="true">
                    {k + 1}
                  </span>
                  <span className="pt-1.5 text-[17px] font-semibold leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <section className="rv border-t border-rule bg-bgSoft py-14 lg:py-[96px]">
          <div className={`${WRAP} grid items-start gap-10 ${areas.length && nearby.length ? 'lg:grid-cols-[1fr_1.2fr] lg:gap-[72px]' : ''}`}>
            {areas.length > 0 && (
              <div>
                <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
                  <span className="h-[2px] w-[22px] bg-accent" aria-hidden="true" />
                  {W.areasEyebrow}
                </div>
                <h2 className={`mt-4 ${H2}`}>{W.areas}</h2>
                <ul className="mt-[26px] grid grid-cols-2 gap-x-6 border-t-2 border-ink">
                  {areas.map((x) => (
                    <li key={x.i} className="flex min-w-0 items-center gap-3 border-b border-rule py-[15px] text-[16px] font-bold leading-[1.2] text-ink">
                      <span className="h-[7px] w-[7px] shrink-0 bg-accent" aria-hidden="true" />
                      <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nearby.length > 0 && (
              <div>
                <h2 className="font-heading text-[clamp(24px,2.6vw,32px)] font-extrabold leading-[1.05] tracking-[-0.024em] text-ink">{AREA_WORDS.nearbyTowns(s.t)}</h2>
                <ul className="mt-[26px] border-t-2 border-ink">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className="group flex items-center justify-between gap-4 border-b border-rule px-0.5 py-[18px] font-heading text-[19px] font-extrabold leading-[1.25] tracking-[-0.01em] text-ink transition-colors hover:text-accent">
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
        <section id="questions" className="rv scroll-mt-20 bg-bg py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.questions}</h2>
            <div className="mt-10 grid gap-x-14 border-t-2 border-ink md:grid-cols-2">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[22px] text-[17px] font-bold leading-[1.3] tracking-[-0.01em] text-ink transition-colors hover:text-accent group-open:text-accent [&::-webkit-details-marker]:hidden">
                    <E p={`${f.path}.q`}>{f.q}</E>
                    <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[50ch] pb-6 text-[15.5px] leading-[1.7] text-inkSoft">
                    <E p={`${f.path}.a`}>{f.a}</E>
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {lead && (
        <section className="rv bg-bgSoft py-16 lg:py-[104px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.reviews}</h2>
            <ProfileReviewsLink extensions={content.extensions} className="mt-3 text-[14px] text-accent" />
            <div className="mt-10"><Quote r={lead} lead /></div>
            {rest.length > 0 && (
              <div className="mt-11 grid gap-x-12 gap-y-8 sm:grid-cols-2">
                {rest.map((r) => <Quote key={r.path} r={r} lead={false} />)}
              </div>
            )}
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[96px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-8 border-t-2 border-ink">
              {related.map((r) => {
                const img = (r.item.image as { url?: string } | undefined)?.url;
                return (
                  <li key={r.slug}>
                    <a
                      href={r.href!}
                      className="group flex items-center gap-4 border-b border-rule py-[18px] transition-[background-color,padding] duration-300 [--rf-stroke:color-mix(in_srgb,var(--ink-soft)_70%,var(--bg))] hover:bg-bgSoft hover:[--rf-stroke:var(--accent)] sm:gap-6 md:hover:pl-3"
                    >
                      <span
                        className="w-12 shrink-0 font-heading text-[32px] font-extrabold leading-[0.9] tracking-[-0.04em] text-transparent sm:w-16 md:text-[44px]"
                        style={{ WebkitTextStrokeWidth: '1.5px', WebkitTextStrokeColor: 'var(--rf-stroke)', transition: '-webkit-text-stroke-color .3s' }}
                        aria-hidden="true"
                      >
                        {numeral(r.index, r.item)}
                      </span>
                      {img && (
                        <span className="relative isolate hidden aspect-[4/3] w-[132px] shrink-0 overflow-hidden rounded-[4px] bg-bgSoft sm:block" aria-hidden="true">
                          <CoverImage url={img} alt="" sizes="132px" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <b className="block font-heading text-[21px] font-extrabold leading-[1.1] tracking-[-0.024em] text-ink md:text-[22px]">
                          <E p={`services.items.${r.index}.t`}>{r.t}</E>
                        </b>
                        {r.tag && (
                          <span className="mt-2 block text-[11.5px] font-bold uppercase tracking-[0.14em] text-accent">
                            <E p={`services.items.${r.index}.tag`}>{r.tag}</E>
                          </span>
                        )}
                      </span>
                      <ArrowRight size={20} weight="bold" className="shrink-0 text-[color:var(--rf-stroke)] transition-[color,transform] duration-300 group-hover:translate-x-1.5" aria-hidden="true" />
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
