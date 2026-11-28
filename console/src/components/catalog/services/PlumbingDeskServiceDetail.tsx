'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskServiceDetail — the body of one service page (/services/<slug>) in Plumbing Front desk
// (canvas approved 2026-11-28, Service page board). The blocks, their data and their words are
// PlumbingServiceDetail's (approved 2026-11-10 to 2026-11-20), each drawn only when the content has
// it; Front desk gives them its own look: the page's one centred column, each block opened by the
// short accent rule with its heading centred, white all the way down, hairlines, the readable
// accent, no band and no graphic. Photos (Our work) run wider than the column.
//   Our work                  job photos tagged to this service, caption and town under the photo;
//                             a job with a before photo is a before and after pair
//   About {service}           the service's own detail, then page.body; Know before you book under it
//   What's included           included[] + notes, two columns with a square tick
//   What affects the price    the client's own answer, id="pricing" for the header's jump link
//   Signs it's time to call   typicalJobs[] + notes, and the phone
//   What to expect            page.expect, else the client's own typical visit, numbered in the type
//   Areas we serve            the service's own towns, then "{Service} in nearby towns"
//   Common questions          tagged customer questions, then page.faq, id="questions"
//   What customers say        EVERY review tagged to this service, with town, source and date
//   Related services          2-3 sibling services with pages
// The closing section is PlumbingDeskFinalCta, which wirePages gives the same serviceSlug.
// Each block carries its own `rv` reveal. Edit paths use the ORIGINAL services.items index.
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
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions, type ServiceReview,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, expectSteps, listWithNotes, ourWorkPhotos, serviceDetail, serviceFacts,
} from '@/lib/servicePage';

export const meta = {
  id: 'plumbing-desk-service-detail',
  category: 'services',
  label: 'Plumbing / Front desk service page body',
  consumes: ['services.items', 'servicePages', 'areaPages', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'work.projects', 'extensions.customerQuestions', 'extensions.brandsCarried', 'brand.address', 'extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/townLinks', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 ("What customers say": 2026-11-20). PlumbingServiceDetail's; "Coverage" is PlumbingTrust's eyebrow. */
export const SERVICE_PAGE_WORDS = {
  included: "What's included",
  signs: "Signs it's time to call",
  expect: 'What to expect',
  areas: 'Areas we serve',
  areasEyebrow: 'Coverage',
  brands: 'Brands we work with',
  questions: 'Common questions',
  related: 'Related services',
  reviews: 'What customers say',
} as const;

const WRAP = 'mx-auto max-w-[1120px] px-5 sm:px-6';
/** The page's one centred column. */
const COL = 'mx-auto max-w-[760px] px-5 sm:px-6';
/** The column: the heading block centred over the content. */
const SIDE = `${COL} grid gap-9 [&>*:first-child]:grid [&>*:first-child]:justify-items-center [&>*:first-child]:text-center`;
const H2 = 'text-balance font-heading text-[clamp(28px,3vw,40px)] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink';
const PAD = 'pt-[72px] lg:pt-[104px]';
const Cap = () => <span className="mx-auto mb-4 block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />;

/** One review under a rule: its stars, the words, the name, its town, source and date. */
function Quote({ r }: { r: ServiceReview }) {
  return (
    <figure className={`m-0 grid justify-items-center border-t border-rule pt-8 text-center ${linkedCard(r)}`}>
      {r.stars && <div className="text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(r.stars)}</div>}
      <blockquote className="m-0 mt-3 max-w-[40ch] text-[19px] leading-[1.5] text-ink lg:text-[21px]">
        <E p={`${r.path}.q`}>{r.q}</E>
      </blockquote>
      <figcaption className="mt-5 text-[15px] leading-[1.45] text-inkSoft">
        {r.a && <b className="block font-bold text-ink"><E p={`${r.path}.a`}>{r.a}</E></b>}
        {r.r && <span className="block">{r.r}</span>}
        <ReviewDetails meta={r.meta} className={r.a || r.r ? 'mt-1' : ''} link="text-[color:var(--accent-text)]" />
      </figcaption>
      <ReviewCardLink review={r} className="mt-3 text-[14px] text-[color:var(--accent-text)]" />
    </figure>
  );
}

export default function PlumbingDeskServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const W = SERVICE_PAGE_WORDS;
  const U = SERVICE_UPGRADE_WORDS;
  const { brand } = content;
  const n = s.index;
  const city = primaryCity(content);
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
  const hasAbout = Boolean(detail) || about.length > 0;

  return (
    <>
      {work.length > 0 && (
        <section className="rv bg-bg pt-[72px] lg:pt-[104px]">
          <div className={WRAP}>
            <div className="grid justify-items-center text-center"><Cap /><h2 className={H2}>{U.ourWork}</h2></div>
            <div className="mt-8">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame="rounded-[6px] bg-bgSoft"
                slide={(k) => {
                  const ph = work[k];
                  const box = 'overflow-hidden rounded-[6px] bg-bgSoft aspect-[3/2] lg:aspect-[16/8]';
                  return (
                    <figure className="m-0">
                      {ph.before ? (
                        <BeforeAfter before={{ url: ph.before.url, alt: headline }} after={{ url: ph.url, alt: headline }} sizes="(min-width: 1280px) 600px, 50vw" className={box} />
                      ) : (
                        <div className={`relative isolate ${box}`}>
                          <CoverImage url={ph.url} alt={headline} sizes="(min-width: 1280px) 1184px, 100vw" />
                        </div>
                      )}
                      {(ph.caption || ph.town) && (
                        <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                          {ph.caption && <b className="font-heading text-[22px] font-bold text-ink"><E p={`${ph.path}.caption`}>{ph.caption}</E></b>}
                          {ph.town && <span className="text-[16px] text-inkSoft">{ph.town}</span>}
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

      {(hasAbout || facts.length > 0) && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div>
              <Cap />
              <h2 className={H2}>
                {hasAbout ? <>{U.about} <E p={`services.items.${n}.t`}>{s.t}</E></> : U.facts}
              </h2>
            </div>
            <div className="min-w-0">
              {detail && (
                <p className="max-w-[54ch] text-[20px] font-medium leading-[1.5] text-ink lg:text-[23px]">
                  <E p={detail.path}>{detail.text}</E>
                </p>
              )}
              {about.map((p) => (
                <p key={p.path} className="mt-4 max-w-[62ch] text-[17px] leading-[1.7] text-inkSoft">
                  <E p={p.path}>{p.text}</E>
                </p>
              ))}
              {facts.length > 0 && (
                <div className={hasAbout ? 'mt-11' : ''}>
                  {hasAbout && (
                    <p className="text-center text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                      {U.facts}
                    </p>
                  )}
                  <dl className="mt-4 grid gap-x-8 gap-y-6 border-t border-rule pt-5 sm:grid-cols-3">
                    {facts.map((f) => (
                      <div key={f.label} className="min-w-0">
                        <dt className="text-[14px] text-inkSoft">{f.label}</dt>
                        <dd className="mt-1 text-[19px] font-bold leading-[1.35] text-ink">
                          {f.values.map((v, j) => (
                            <span key={v.path}>{j > 0 && ', '}<E p={v.path}>{v.text}</E></span>
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {included.length > 0 && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{W.included}</h2></div>
            <ul className="rv-stagger grid gap-x-10 gap-y-7 sm:grid-cols-2">
              {included.map((x) => (
                <li key={x.path} className="flex items-start gap-4">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[4px] bg-accent text-accentFg" aria-hidden="true"><Check size={15} weight="bold" /></span>
                  <span className="min-w-0">
                    <b className="block text-[19px] font-bold leading-[1.3] text-ink"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1 block text-[16px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* What affects the price: the client's own answer to Q5, word for word; hidden when they gave none. */}
      {prices.length > 0 && (
        <section id="pricing" className={`rv scroll-mt-24 bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{AREA_WORDS.priceFactors}</h2></div>
            <ul className="border-t border-rule">
              {prices.map((x) => (
                <li key={x.path} className="border-b border-rule py-5 text-[19px] font-semibold leading-[1.45] text-ink lg:text-[21px]">
                  <E p={x.path}>{x.text}</E>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {signs.length > 0 && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{W.signs}</h2></div>
            <div>
              <ul className="rv-stagger grid gap-x-8 gap-y-7 sm:grid-cols-2">
                {signs.map((x) => (
                  <li key={x.path} className="border-t border-rule pt-4">
                    <b className="block text-[19px] font-bold leading-[1.3] text-ink"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[16px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </li>
                ))}
              </ul>
              {brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className="mt-9 inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
                >
                  <Phone size={19} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
          </div>
        </section>
      )}

      {expect.length > 0 && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{W.expect}</h2></div>
            <ol className="grid border-b border-rule">
              {expect.map((x, k) => (
                <li key={x.path} className="grid grid-cols-[48px_minmax(0,1fr)] items-baseline gap-4 border-t border-rule py-5">
                  <span className="font-heading text-[30px] font-extrabold leading-none text-[color:var(--accent-text)] tabular-nums" aria-hidden="true">{k + 1}</span>
                  <span className="text-[18px] leading-[1.55] text-ink"><E p={x.path}>{x.text}</E></span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {(areas.length > 0 || nearby.length > 0) && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={`${COL} grid items-start gap-12`}>
            {areas.length > 0 && (
              <div>
                <div className="grid justify-items-center text-center">
                  <Cap />
                  <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">{W.areasEyebrow}</p>
                  <h2 className={`mt-4 ${H2}`}>{W.areas}</h2>
                </div>
                <ul className="mt-7 grid border-b border-rule text-center sm:grid-cols-2 sm:gap-x-11">
                  {areas.map((x) => (
                    <li key={x.i} className="border-t border-rule py-3.5 text-[18px] font-semibold text-ink sm:text-[19px]">
                      <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {nearby.length > 0 && (
              <div>
                <h3 className="text-center font-heading text-[20px] font-extrabold leading-[1.2] tracking-[-0.015em] text-ink">{AREA_WORDS.nearbyTowns(s.t)}</h3>
                <ul className="mt-4 grid border-b border-rule">
                  {nearby.map((t) => (
                    <li key={t.href}>
                      <a href={t.href} className="group flex items-center justify-between gap-2 border-t border-rule py-3.5 text-[17px] font-semibold text-ink transition-colors hover:text-[color:var(--accent-text)]">
                        {AREA_WORDS.inTown(s.t, t.town)}
                        <ArrowRight size={17} weight="bold" className="shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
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
        <section id="questions" className={`rv scroll-mt-24 bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{W.questions}</h2></div>
            <div className="border-t border-rule">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-[22px] text-[18px] font-bold leading-[1.35] text-ink transition-colors hover:text-[color:var(--accent-text)] group-open:text-[color:var(--accent-text)] lg:text-[20px] [&::-webkit-details-marker]:hidden">
                    <E p={`${f.path}.q`}>{f.q}</E>
                    <Plus size={19} weight="bold" className="mt-1 shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="max-w-[62ch] pb-6 text-[16.5px] leading-[1.7] text-inkSoft"><E p={`${f.path}.a`}>{f.a}</E></p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div>
              <Cap />
              <h2 className={H2}>{W.reviews}</h2>
              <ProfileReviewsLink extensions={content.extensions} className="mt-4 text-[15px] text-[color:var(--accent-text)]" />
            </div>
            <div className="grid content-start gap-8 border-b border-rule pb-8">
              {reviews.map((r) => <Quote key={r.path} r={r} />)}
            </div>
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className={`rv bg-bg ${PAD}`}>
          <div className={SIDE}>
            <div><Cap /><h2 className={H2}>{W.related}</h2></div>
            <ul className="rv-stagger border-b border-rule">
              {related.map((r) => {
                const img = (r.item.image as { url?: string } | undefined)?.url;
                return (
                  <li key={r.slug}>
                    <a href={r.href!} className="group flex items-center gap-5 border-t border-rule py-4">
                      {img && (
                        <span className="relative isolate block aspect-[4/3] w-[96px] shrink-0 overflow-hidden rounded-[6px] bg-bgSoft" aria-hidden="true">
                          <CoverImage url={img} alt="" sizes="96px" />
                        </span>
                      )}
                      <span className="min-w-0">
                      {r.tag && (
                        <span className="block text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                          <E p={`services.items.${r.index}.tag`}>{r.tag}</E>
                        </span>
                      )}
                      <b className="mt-1 flex items-start gap-2 font-heading text-[21px] font-extrabold leading-[1.15] text-ink transition-colors group-hover:text-[color:var(--accent-text)]">
                        <E p={`services.items.${r.index}.t`}>{r.t}</E>
                        <ArrowRight size={18} weight="bold" className="mt-1 shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                      </b>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
      <div className="h-[72px] bg-bg lg:h-[112px]" aria-hidden="true" />
    </>
  );
}
