'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnServiceDetail — the body of one per-service page (/services/<slug>), blocks 4–12 of
// service-page-spec.md §3, in the approved Lawn language: soft and airy, 22px cards, hairline
// ledgers, forest and sun gold. Every block renders ONE service's own content and is omitted when
// its data is absent (D5); no block is a site-wide section, so no two service pages share a body.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Lawn care template visual upgrade", Service page
// board): no drawn graphics (the ring per sign and the mow-stripe field behind the towns are gone).
// With the fields he approved on 2026-11-20, each only when the content has it:
//   Our work                  job photos tagged to this service, each with the client's caption and
//                             the job's town; a job with a before photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given
//   What's included           included[] + page.includedNotes, a hairline ledger with a green tick
//   What affects the price    the client's own answer (Q5), id="pricing" for the header's jump link
//   Signs it's time to call   typicalJobs[] + page.signNotes on the forest band, sun markers
//   What to expect            page.expect; else the client's own typical visit (never both)
//   Areas we serve            the service's own towns as chips, beside "{Service} in nearby towns",
//                             one soft green band
//   Common questions          tagged customer questions, then page.faq, rounded rows (LawnFaq's)
//   What customers say        EVERY review tagged to this service; the first is featured
//   Related services          2–3 sibling services that have pages: LawnServices' photo cards
// "Starting at", "/ visit" and "Ask for a quote" are in LawnServiceHeader. Block 13 is
// LawnFinalCta, which wirePages gives the same serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component belongs in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. Headings were approved word
// for word on 2026-11-10 to 2026-11-12, "What customers say" on 2026-11-20. Every colour is a palette
// token: forest = ink-panel-2, sun gold = the editable accent2 slot (marks on dark only), green
// tints = accent mixed into bg.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight, Check, MapPin, Phone, Plus, Star } from '@phosphor-icons/react';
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
  id: 'lawn-service-detail',
  category: 'services',
  label: 'Lawn / Service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/icons', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 ("Coverage" and "/ visit" are the Lawn template's own; "What customers say": 2026-11-20). */
export const SERVICE_PAGE_WORDS = {
  included: "What's included",
  signs: "Signs it's time to call",
  expect: 'What to expect',
  startingAt: 'Starting at',
  perVisit: '/ visit',
  askForQuote: 'Ask for a quote',
  areas: 'Areas we serve',
  areasEyebrow: 'Coverage',
  brands: 'Brands we work with',
  questions: 'Common questions',
  related: 'Related services',
  details: 'Details',
  reviews: 'What customers say',
} as const;

const WRAP = 'mx-auto max-w-[1120px] px-5 sm:px-6';
const H2 = 'font-heading text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink';
const CARD = 'shadow-brand-1 rounded-[22px] border border-rule bg-bg';
/** The short rounded green bar over each heading (Lawn's eyebrow mark, with no words). */
const Cap = ({ center = false, tone = 'bg-accent' }: { center?: boolean; tone?: string }) => (
  <span className={`mb-4 block h-1 w-10 rounded-full ${tone} ${center ? 'mx-auto' : ''}`} aria-hidden="true" />
);

/** One review as a card: the stars it carries, the words, the name, its town, source and date. */
function ReviewCard({ r, featured }: { r: ServiceReview; featured: boolean }) {
  return (
    <figure className={`${CARD} m-0 flex flex-col ${featured ? 'p-7 lg:row-span-2 lg:p-11' : 'p-[26px] lg:px-7'} ${linkedCard(r)}`}>
      {featured && (
        <span
          className="block font-heading text-[96px] font-black leading-[0.6]"
          style={{ color: 'color-mix(in srgb, var(--accent) 14%, var(--bg))' }}
          aria-hidden="true"
        >
          &ldquo;
        </span>
      )}
      {r.stars && (
        <div className={`flex text-[color:var(--star)] ${featured ? 'mt-3' : ''}`} aria-hidden="true">
          {Array.from({ length: r.stars }, (_, j) => <Star key={j} size={featured ? 15 : 14} weight="fill" />)}
        </div>
      )}
      <blockquote
        className={`m-0 text-ink ${featured ? 'mt-3 text-[clamp(20px,2vw,26px)] font-medium leading-[1.45] tracking-[-0.01em]' : 'mt-2.5 text-[16px] leading-[1.6]'}`}
      >
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className={`text-[13.5px] leading-[1.45] text-inkSoft ${featured ? 'mt-6' : 'mt-4'}`}>
        {r.a && <b className={`block font-bold text-ink ${featured ? 'text-[15.5px]' : ''}`}><E p={`${r.path}.a`}>{r.a}</E></b>}
        {r.r && <span className="block">{r.r}</span>}
        <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-0.5' : ''} link="text-accent" />
      </figcaption>
      <ReviewCardLink review={r} className={`text-accent ${featured ? 'mt-5 text-[14px]' : 'mt-3 text-[13.5px]'}`} />
    </figure>
  );
}

export default function LawnServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const W = SERVICE_PAGE_WORDS;
  const U = SERVICE_UPGRADE_WORDS;
  const { brand, services } = content;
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
                frame="rounded-[22px] bg-bgSoft"
                slide={(k) => {
                  const ph = work[k];
                  const box = 'shadow-brand-1 overflow-hidden rounded-[22px] bg-bgSoft aspect-[3/2] lg:aspect-[16/8]';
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
                            <span className="flex items-center gap-1.5 font-bold text-inkSoft">
                              <MapPin size={16} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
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
              <aside className="rounded-[22px] bg-bgSoft px-[26px] pb-7 pt-[26px] lg:mt-[22px] lg:px-8">
                <h2 className="font-heading text-[22px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink">{U.facts}</h2>
                <dl className="mt-1">
                  {facts.map((f) => (
                    <div key={f.label} className="mt-4 border-t border-rule pt-4">
                      <dt className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-accent">{f.label}</dt>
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
            <ul className="rv-stagger mt-9 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {included.map((x) => (
                <li key={x.path} className="border-t border-[color:color-mix(in_srgb,var(--accent)_22%,var(--rule))] pb-[26px] pt-6">
                  <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-accent text-accentFg" aria-hidden="true">
                    <Check size={18} weight="bold" />
                  </span>
                  <b className="mt-4 block font-heading text-[20px] font-extrabold leading-[1.2] tracking-[-0.02em] text-ink"><E p={x.path}>{x.text}</E></b>
                  {x.note && <span className="mt-2 block text-[15px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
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
            <ul className="flex flex-col gap-2.5">
              {prices.map((x) => (
                <li key={x.path} className="flex items-center gap-3.5 rounded-[16px] bg-bgSoft px-[22px] py-4 text-[17px] font-bold leading-[1.45] text-ink">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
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
              <h2 className="font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-onInk">{W.signs}</h2>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[14px] bg-accent px-[22px] py-[14px] font-heading text-[18px] font-bold tracking-[-0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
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
                  className="flex items-start gap-4 rounded-[18px] border border-[color:color-mix(in_srgb,var(--on-ink)_16%,transparent)] bg-[color:color-mix(in_srgb,var(--on-ink)_6%,transparent)] px-[22px] py-5"
                >
                  <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[color:var(--accent-2)]" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block font-heading text-[19px] font-extrabold leading-[1.25] tracking-[-0.015em] text-onInk"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[15px] leading-[1.6] text-onInkSoft"><E p={x.notePath}>{x.note}</E></span>}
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
                  <span className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-accent font-heading text-[22px] font-extrabold text-accentFg" aria-hidden="true">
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
        <section className="rv bg-bgSoft py-14 lg:py-[100px]">
          <div className={`${WRAP} grid items-start gap-10 ${areas.length && nearby.length ? 'lg:grid-cols-[1fr_1.2fr] lg:gap-[72px]' : ''}`}>
            {areas.length > 0 && (
              <div>
                <Cap />
                <h2 className={H2}>{W.areas}</h2>
                <ul className="mt-[26px] flex flex-wrap gap-2.5">
                  {areas.map((x) => (
                    <li key={x.i} className="rounded-full border border-rule bg-bg px-[18px] py-2.5 text-[15px] font-bold text-ink">
                      <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nearby.length > 0 && (
              <div>
                <h2 className="font-heading text-[clamp(24px,2.6vw,32px)] font-extrabold leading-[1.08] tracking-[-0.022em] text-ink">{AREA_WORDS.nearbyTowns(s.t)}</h2>
                <ul className="mt-[22px] flex flex-col gap-2.5">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className="group flex items-center justify-between gap-4 rounded-[16px] border border-rule bg-bg px-[22px] py-4 font-heading text-[17px] font-extrabold leading-[1.25] tracking-[-0.01em] text-ink transition-colors hover:border-accent hover:text-accent">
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
            <div className="mx-auto max-w-[640px] text-center">
              <Cap center />
              <h2 className={H2}>{W.questions}</h2>
            </div>
            <div className="mx-auto mt-10 flex max-w-[820px] flex-col gap-3">
              {questions.map((f, k) => (
                <details
                  key={f.path}
                  open={k === 0}
                  className="group overflow-hidden rounded-[20px] border border-rule bg-bg transition-colors duration-300 open:border-accent open:bg-bgSoft"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 text-[17px] font-bold leading-[1.3] tracking-[-0.012em] text-ink [&::-webkit-details-marker]:hidden">
                    <E p={`${f.path}.q`}>{f.q}</E>
                    <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="px-6 pb-[22px] text-[15.5px] leading-[1.7] text-inkSoft">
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
            <div className={`mt-10 grid gap-6 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : ''}`}>
              <ReviewCard r={lead} featured />
              {rest.map((r) => <ReviewCard key={r.path} r={r} featured={false} />)}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[100px]">
          <div className={WRAP}>
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => {
                const item = services.items[r.index];
                const photo = item?.image?.url;
                return (
                  <li key={r.slug} className="flex">
                    <a href={r.href!} className={`group hover-lift ${CARD} flex w-full flex-col overflow-hidden hover:shadow-brand-3`}>
                      {photo ? (
                        <span className="relative isolate block aspect-[16/9] overflow-hidden bg-bgSoft">
                          <CoverImage url={photo} alt={item?.image?.alt ?? r.t} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                        </span>
                      ) : (
                        <span className="mx-6 mt-6 grid h-14 w-14 place-items-center rounded-full text-accent" style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--bg))' }} aria-hidden="true">
                          <Ico icon={serviceIcon(item?.icon, item?.tag)} size={24} />
                        </span>
                      )}
                      <span className="flex flex-1 flex-col px-6 pb-5 pt-5">
                        <b className="block font-heading text-[20px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink">
                          <E p={`services.items.${r.index}.t`}>{r.t}</E>
                        </b>
                        <span className="mt-auto block pt-4">
                          <span className="flex items-center gap-2 border-t border-rule pt-4 text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-accent">
                            {r.tag && <E p={`services.items.${r.index}.tag`}>{r.tag}</E>}
                            <span className="ml-auto flex items-center gap-1.5 text-[14px] font-bold normal-case tracking-normal">
                              {W.details}
                              <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px]" />
                            </span>
                          </span>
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
