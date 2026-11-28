'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesServiceDetail — the body of one per-service page (/services/<slug>) in the Car detailing
// Lanes look (Xander approved the canvas "Car detailing Lanes template mockup" on 2026-11-28): every
// block is one full-width row split from the next by a hairline, its heading on the left third and its
// content on the right, on the white. Each block renders ONE service's own content and is omitted when
// its data is absent (D5); no block is a site-wide section, so no two service pages share a body.
//
// The blocks, their order, their data and their words are DetailServiceDetail's (approved word for word
// 2026-11-10 to 2026-11-12, "What customers say" 2026-11-20), each only when the content has it:
//   Our work                  job photos tagged to this service, caption and town; a job with a before
//                             photo is a before and after pair
//   About {service}           the service's own detail (client), then page.body (generated)
//   Know before you book      duration, areas, brands (service's own, else site-wide)
//   What's included           included[] + page.includedNotes, rows with an accent tick
//   What affects the price    the client's own answer (Q5) as rows, id="pricing"
//   Signs it's time to call   typicalJobs[] + page.signNotes, with the phone
//   What to expect            page.expect; else the client's own typical visit (never both), numbered
//   Areas we serve            the service's own towns, beside "{Service} in nearby towns"
//   Common questions          tagged customer questions, then page.faq, id="questions"
//   What customers say        EVERY review tagged to this service, with town, source and date and its
//                             link, and the link to all of the business's reviews
//   Related services          2–3 sibling services that have pages, as the home's package rows
// "Starting at" and "Ask for a quote" are in DetailLanesServiceHeader; the closing band is
// DetailLanesFinalCta with the same serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts). Edit paths use the ORIGINAL services.items index. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import type { ReactNode } from 'react';
import { ArrowRight, Check, MapPin, Phone, Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { BeforeAfter, ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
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
  id: 'detail-lanes-service-detail',
  category: 'services',
  label: 'Car Detailing Lanes / Service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 ("Service area" and "starting at" are the detailing templates' own; "What customers say": 2026-11-20). */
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

const WRAP = 'mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12';
const H2 = 'text-balance font-heading text-[clamp(28px,2.6vw,36px)] font-bold leading-[1.1] tracking-[-0.03em] text-ink';
const ACCENT = 'text-[color:var(--accent-text)]';

/** One Lanes row: the heading on the left third, the content on the right, a hairline above. */
function Row({ id, heading, children, eyebrow }: { id?: string; heading: ReactNode; children: ReactNode; eyebrow?: string }) {
  return (
    <section id={id} className="rv scroll-mt-20 border-t border-rule bg-bg py-14 lg:py-[88px]">
      <div className={`${WRAP} grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16`}>
        <div>
          {eyebrow && <p className={`mb-3.5 text-[13px] font-semibold uppercase tracking-[0.16em] ${ACCENT}`}>{eyebrow}</p>}
          <h2 className={H2}>{heading}</h2>
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

/** One review as a row: the words, then the stars, name, town, source and date, and its link. */
function ReviewRow({ r }: { r: ServiceReview }) {
  return (
    <figure className={`m-0 grid gap-x-10 gap-y-3 border-t border-rule py-7 first:border-t-0 first:pt-0 md:grid-cols-[7fr_4fr] ${linkedCard(r)}`}>
      <blockquote className="text-[19px] leading-[1.5] text-ink sm:text-[21px]">
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className="text-[15px] leading-[1.5] text-inkSoft">
        {r.stars && <p className={`text-[15px] tracking-[3px] ${ACCENT}`} aria-hidden="true">{'★'.repeat(r.stars)}</p>}
        {r.a && <b className="mt-1.5 block font-semibold text-ink"><E p={`${r.path}.a`}>{r.a}</E></b>}
        {r.r && <span className="block">{r.r}</span>}
        <ReviewDetails meta={r.meta} className="mt-0.5" link={ACCENT} />
        <ReviewCardLink review={r} className={`mt-3 ${ACCENT}`} />
      </figcaption>
    </figure>
  );
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export default function DetailLanesServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
        <Row heading={U.ourWork}>
          <WorkCarousel
            photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
            frame="rounded-[4px]"
            slide={(k) => {
              const ph = work[k];
              const box = 'overflow-hidden rounded-[4px] bg-bgSoft aspect-[3/2] lg:aspect-[16/9]';
              return (
                <figure className="m-0">
                  {ph.before ? (
                    <BeforeAfter
                      before={{ url: ph.before.url, alt: headline }}
                      after={{ url: ph.url, alt: headline }}
                      sizes="(min-width: 1248px) 380px, 50vw"
                      className={box}
                    />
                  ) : (
                    <div className={`relative isolate ${box}`}>
                      <CoverImage url={ph.url} alt={headline} sizes="(min-width: 1248px) 760px, 100vw" />
                    </div>
                  )}
                  {(ph.caption || ph.town) && (
                    <figcaption className="mt-3.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-[15px]">
                      {ph.caption && <b className="font-semibold text-ink"><E p={`${ph.path}.caption`}>{ph.caption}</E></b>}
                      {ph.town && (
                        <span className="flex items-center gap-1.5 text-inkSoft">
                          <MapPin size={15} weight="fill" className={`shrink-0 ${ACCENT}`} aria-hidden="true" />
                          {ph.town}
                        </span>
                      )}
                    </figcaption>
                  )}
                </figure>
              );
            }}
          />
        </Row>
      )}

      {(detail || about.length > 0) && (
        <Row heading={<>{U.about} <E p={`services.items.${n}.t`}>{s.t}</E></>}>
          {detail && (
            <p className="max-w-[60ch] text-[19px] font-medium leading-[1.6] text-ink">
              <E p={detail.path}>{detail.text}</E>
            </p>
          )}
          {about.map((p) => (
            <p key={p.path} className={`max-w-[64ch] text-[17px] leading-[1.7] text-inkSoft ${detail || p !== about[0] ? 'mt-4' : ''}`}>
              <E p={p.path}>{p.text}</E>
            </p>
          ))}
        </Row>
      )}

      {facts.length > 0 && (
        <Row heading={U.facts}>
          <dl className="border-b border-rule">
            {facts.map((f) => (
              <div key={f.label} className="grid gap-x-8 gap-y-1 border-t border-rule py-[18px] sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <dt className="text-[13px] font-semibold uppercase tracking-[0.12em] text-inkSoft">{f.label}</dt>
                <dd className="font-heading text-[18px] font-semibold leading-[1.35] tracking-[-0.01em] text-ink">
                  {f.values.map((v, j) => (
                    <span key={v.path}>{j > 0 && ', '}<E p={v.path}>{v.text}</E></span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </Row>
      )}

      {included.length > 0 && (
        <Row heading={W.included}>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {included.map((x) => (
              <li key={x.path} className="flex items-start gap-3 border-t border-rule py-[18px]">
                <Check size={18} weight="bold" className={`mt-1 shrink-0 ${ACCENT}`} aria-hidden="true" />
                <span className="min-w-0">
                  <b className="block text-[17px] font-semibold leading-[1.4] text-ink"><E p={x.path}>{x.text}</E></b>
                  {x.note && <span className="mt-1 block text-[15px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                </span>
              </li>
            ))}
          </ul>
        </Row>
      )}

      {/* What affects the price: the client's own answer to Q5, word for word; hidden when they gave none. */}
      {prices.length > 0 && (
        <Row id="pricing" heading={AREA_WORDS.priceFactors}>
          <ul className="border-b border-rule">
            {prices.map((x) => (
              <li key={x.path} className="border-t border-rule py-[18px] text-[17px] font-semibold leading-[1.45] text-ink">
                <E p={x.path}>{x.text}</E>
              </li>
            ))}
          </ul>
        </Row>
      )}

      {signs.length > 0 && (
        <Row
          heading={
            <>
              {W.signs}
              {brand.phoneHref && (
                <span className="mt-6 block">
                  <a
                    href={brand.phoneHref}
                    className="inline-flex min-h-[56px] items-center justify-center gap-2.5 rounded-[4px] bg-accent px-6 font-sans text-[17px] font-semibold tracking-normal text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 max-sm:w-full"
                  >
                    <Phone size={18} weight="fill" aria-hidden="true" />
                    <E p="brand.phone">{brand.phone}</E>
                  </a>
                </span>
              )}
            </>
          }
        >
          <ul className="border-b border-rule">
            {signs.map((x) => (
              <li key={x.path} className="border-t border-rule py-[18px]">
                <b className="block font-heading text-[19px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink"><E p={x.path}>{x.text}</E></b>
                {x.note && <span className="mt-1 block text-[15.5px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
              </li>
            ))}
          </ul>
        </Row>
      )}

      {expect.length > 0 && (
        <Row heading={W.expect}>
          <ol className="grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {expect.map((x, k) => (
              <li key={x.path}>
                <span className={`block font-heading text-[40px] font-bold leading-none tracking-[-0.03em] ${ACCENT}`} aria-hidden="true">{k + 1}</span>
                <span className="mt-3 block text-[17px] leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
              </li>
            ))}
          </ol>
        </Row>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <Row eyebrow={W.areasEyebrow} heading={W.areas}>
          {areas.length > 0 && (
            <ul className="flex flex-wrap gap-x-8 gap-y-2.5">
              {areas.map((x) => (
                <li key={x.i} className="font-heading text-[21px] font-semibold tracking-[-0.015em] text-ink">
                  <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                </li>
              ))}
            </ul>
          )}
          {nearby.length > 0 && (
            <div className={areas.length ? 'mt-10' : ''}>
              <h3 className="font-heading text-[19px] font-bold tracking-[-0.02em] text-ink">{AREA_WORDS.nearbyTowns(s.t)}</h3>
              <ul className="mt-3 border-b border-rule">
                {nearby.map((t) => (
                  <li key={t.href}>
                    <a href={t.href} className="group flex items-center justify-between gap-4 border-t border-rule py-4 text-[17px] font-semibold text-ink transition-colors hover:text-[color:var(--accent-text)]">
                      {AREA_WORDS.inTown(s.t, t.town)}
                      <ArrowRight size={18} weight="bold" className={`shrink-0 transition-transform duration-300 group-hover:translate-x-1 ${ACCENT}`} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Row>
      )}

      {questions.length > 0 && (
        <Row id="questions" heading={W.questions}>
          <div className="border-b border-rule">
            {questions.map((f, k) => (
              <details key={f.path} open={k === 0} className="group border-t border-rule">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-heading text-[18px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink transition-colors hover:text-[color:var(--accent-text)] [&::-webkit-details-marker]:hidden">
                  <E p={`${f.path}.q`}>{f.q}</E>
                  <Plus size={18} weight="bold" className={`shrink-0 transition-transform duration-300 group-open:rotate-45 ${ACCENT}`} aria-hidden="true" />
                </summary>
                <p className="max-w-[64ch] pb-6 text-[16px] leading-[1.7] text-inkSoft">
                  <E p={`${f.path}.a`}>{f.a}</E>
                </p>
              </details>
            ))}
          </div>
        </Row>
      )}

      {reviews.length > 0 && (
        <Row
          heading={
            <>
              {W.reviews}
              <ProfileReviewsLink extensions={content.extensions} className={`font-sans text-[15px] font-semibold tracking-normal ${ACCENT}`} wrap="mt-3" />
            </>
          }
        >
          {reviews.map((r) => <ReviewRow key={r.path} r={r} />)}
        </Row>
      )}

      {related.length > 0 && (
        <Row heading={W.related}>
          <ul className="border-b border-rule">
            {related.map((r) => {
              const img = str((r.item.image as { url?: unknown } | undefined)?.url);
              const from = str(r.item.priceFrom);
              return (
                <li key={r.slug}>
                  <a href={r.href!} className="group grid items-center gap-x-8 gap-y-3 border-t border-rule py-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,1.4fr)_minmax(0,2fr)]">
                    <b className="font-heading text-[20px] font-bold leading-[1.2] tracking-[-0.02em] text-ink transition-colors group-hover:text-[color:var(--accent-text)]">
                      <E p={`services.items.${r.index}.t`}>{r.t}</E>
                    </b>
                    <span className="text-[13px] font-semibold uppercase tracking-[0.1em] text-inkSoft">
                      {from && (
                        <>
                          {W.priceNote}
                          <b className="mt-1 block font-heading text-[18px] font-bold normal-case tracking-[-0.02em] text-ink">
                            <E p={`services.items.${r.index}.priceFrom`}>{from}</E>
                          </b>
                        </>
                      )}
                    </span>
                    {img ? (
                      <span className="relative isolate block aspect-[21/9] overflow-hidden rounded-[4px] bg-bgSoft max-sm:order-first">
                        <CoverImage url={img} alt="" sizes="(min-width: 640px) 240px, 100vw" />
                      </span>
                    ) : (
                      <span className="max-sm:hidden" />
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        </Row>
      )}
    </>
  );
}
