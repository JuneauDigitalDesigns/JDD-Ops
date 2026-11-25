'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailServiceDetail — the body of one per-service page (/services/<slug>), blocks 4–12 of
// service-page-spec.md §3, in the approved Car Detailing language (service-pages mockup, `.v-detail`
// overrides, Xander 2026-11-10): dark glass panels, gold for the ticks, the steps and the rings.
// Same data, omission rules and edit paths as HvacServiceDetail; only the idiom differs.
// Upgraded 2026-11-11 (Xander approved the mockup "HVAC Service Page Upgrade"): the price moved
// into the header, the job photos lead, and the page carries generated explanation for search.
//   Our work                  job photos tagged to this service (client photos only, never stock)   glass-framed photos, no grade
//   About {service}           services.items[i].page.body       (generated: facts + general trade knowledge)
//   Know before you book      duration, areas, brands (service's own, else site-wide); only rows given   glass box, gold top bar
//   What's included           included[] + page.includedNotes   (glass cards, gold-ringed ticks, staggered reveal: motion 1)
//   Signs it's time to call   typicalJobs[] + page.signNotes    (ink-panel band, gold ring per sign: motion 2)
//   What to expect            services.items[i].page.expect     (generated)    gold numbered steps
//   Areas we serve            services.items[i].areas           (own towns only)  ringed band, gold-dotted towns
//   Common questions          tagged customer questions, then page.faq (3–5)    hairline rows on the slate band
//   Proof                     a review tagged to this service                   glass quote card
//   Related services          2–3 sibling services that have pages, same tag first   glass package cards
// "Starting at" and "Ask for a quote" are in DetailServiceHeader now.
// Block 13 is DetailFinalCta, the template's one light band, which wirePages gives the same
// serviceSlug.
//
// Each block carries its own `rv` scroll reveal, so this component is in SELF_ANIMATED
// (revealPolicy.ts): a reveal on the whole body would fade a page-tall block. Edit paths use the
// ORIGINAL services.items index. Headings were approved word for word on 2026-11-10; "Service
// area" and "starting at" are the words DetailTrust and DetailServices already use.
//
// Every colour is a palette token: glass is ink at 4% / 9% over the ground (DetailServices'
// cards), the gold bar and mark are the accent pulled toward black, the signs band is ink-panel
// (one step darker than the ground, as DetailFooter), and the questions band is bg mixed toward
// ink (DetailFaq: this palette's --ink-panel-2 is accent-tinted and hides the rules).
// ─────────────────────────────────────────────────────────────────────────────
import { Check, Plus, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { ServiceNearbyTowns, ServicePriceFactors, type ServiceBlockLook } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { WorkCarousel } from '@/lib/PhotoCarousel';
import {
  primaryCity, relatedServices, serviceBySlug, serviceList, serviceProof, serviceQuestions,
} from '@/lib/serviceLinks';
import {
  SERVICE_UPGRADE_WORDS, aboutParagraphs, listWithNotes, ourWorkPhotos, serviceFacts,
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

/** Approved word for word, 2026-11-10 ("Service area" and "starting at" are this template's own). */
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
} as const;

const DARK_GOLD = 'color-mix(in srgb, var(--accent) 65%, black)';
const GOLD_BAR = `linear-gradient(90deg, var(--accent), ${DARK_GOLD} 60%, transparent)`;
const GOLD_MARK = `linear-gradient(145deg, var(--accent), ${DARK_GOLD})`;
/** Glass: ink at 4% over the ground, with a 9% ink hairline (DetailServices' package cards). */
const GLASS = 'border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)]';
const HAIR = 'border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)]';

const Cap = ({ center = false }: { center?: boolean }) => (
  <span className={`mb-[18px] block h-1 w-11 rounded-full ${center ? 'mx-auto' : ''}`} style={{ background: GOLD_BAR }} aria-hidden="true" />
);
const H2 = 'font-heading text-[30px] font-extrabold leading-[1.04] tracking-[-0.016em] text-ink lg:text-[36px]';
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** How this trade draws the two town-era blocks (lib/TownPage.tsx; approved 2026-11-12). */
const blockLook = (band: string): ServiceBlockLook => ({
  cap: <Cap />,
  h2: H2,
  band,
  card: 'rounded-[12px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)]',
  link: 'text-accent',
});

export default function DetailServiceDetail({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const W = SERVICE_PAGE_WORDS;
  const { brand } = content;
  const n = s.index;
  const U = SERVICE_UPGRADE_WORDS;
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
        <section className="rv bg-bg pb-4 pt-14 lg:pt-[92px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{U.ourWork}</h2>
            <div className="mt-7">
              <WorkCarousel
                photos={work.map((ph) => ({ url: ph.url, alt: headline }))}
                frame={`rounded-[12px] ${GLASS}`}
                aspect="aspect-[3/2] lg:aspect-[16/9]"
              />
            </div>
          </div>
        </section>
      )}

      {(about.length > 0 || facts.length > 0) && (
        <section className="rv bg-bg py-14 lg:py-[88px]">
          <div className={`mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:gap-14 ${about.length && facts.length ? 'lg:grid-cols-[1.6fr_1fr]' : ''}`}>
            {about.length > 0 && (
              <div>
                <Cap />
                <h2 className={H2}>
                  {U.about} <E p={`services.items.${n}.t`}>{s.t}</E>
                </h2>
                {about.map((p) => (
                  <p key={p.path} className="mt-5 max-w-[62ch] text-[16.5px] leading-[1.75] text-inkSoft">
                    <E p={p.path}>{p.text}</E>
                  </p>
                ))}
              </div>
            )}
            {facts.length > 0 && (
              <aside className={`relative overflow-hidden rounded-[12px] p-6 sm:p-7 lg:mt-[22px] ${GLASS}`}>
                <span className="absolute inset-x-0 top-0 h-1" style={{ background: GOLD_BAR }} aria-hidden="true" />
                <h2 className="font-heading text-[20px] font-extrabold leading-[1.15] tracking-[-0.016em] text-ink">{U.facts}</h2>
                <dl className="mt-1">
                  {facts.map((f, k) => (
                    <div key={f.label} className={k ? `mt-4 border-t pt-4 ${HAIR}` : 'mt-4'}>
                      <dt className="text-[11px] font-bold uppercase leading-none tracking-[0.14em] text-accent">{f.label}</dt>
                      <dd className="mt-2 font-heading text-[17px] font-extrabold leading-[1.3] tracking-[-0.01em] text-ink">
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
        <section className="rv bg-bgSoft py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.included}</h2>
            <ul className="rv-stagger mt-8 grid gap-4 sm:grid-cols-2 lg:gap-[18px]">
              {included.map((x) => (
                <li key={x.path} className={`flex items-start gap-4 rounded-[12px] p-5 sm:p-6 ${GLASS}`}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_45%,transparent)]" aria-hidden="true">
                    <Check size={17} weight="bold" />
                  </span>
                  <span className="min-w-0">
                    <b className="block text-[16px] font-semibold leading-[1.4] text-ink"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[14.5px] leading-[1.6] text-inkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* What affects the price: the client's own answer to Q5, hidden when they gave none. */}
      <ServicePriceFactors s={s} look={blockLook('bg-bg')} />

      {signs.length > 0 && (
        <section className="rv bg-inkPanel py-16 text-onInk lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className="font-heading text-[30px] font-extrabold leading-[1.04] tracking-[-0.016em] text-onInk lg:text-[36px]">{W.signs}</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:gap-[18px]">
              {signs.map((x) => (
                <li
                  key={x.path}
                  className="flex items-start gap-4 rounded-[12px] border border-ruleInk bg-[color:color-mix(in_srgb,var(--on-ink)_4%,transparent)] p-5 sm:p-6"
                >
                  <span className="sign-ring mt-1.5 h-3 w-3 shrink-0 rounded-full bg-accent text-accent" aria-hidden="true" />
                  <span className="min-w-0">
                    <b className="block text-[16px] font-semibold leading-[1.4] text-onInk"><E p={x.path}>{x.text}</E></b>
                    {x.note && <span className="mt-1.5 block text-[14.5px] leading-[1.6] text-onInkSoft"><E p={x.notePath}>{x.note}</E></span>}
                  </span>
                </li>
              ))}
            </ul>
            {brand.phoneHref && (
              <a
                href={brand.phoneHref}
                className="mt-8 inline-flex w-full items-center justify-center gap-[10px] rounded-[8px] bg-accent px-[22px] py-[14px] font-heading text-[19px] font-extrabold tracking-[-0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:w-auto"
                style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
              >
                <Phone size={18} weight="fill" aria-hidden="true" />
                <E p="brand.phone">{brand.phone}</E>
              </a>
            )}
          </div>
        </section>
      )}

      {expect.length > 0 && (
        <section className="rv bg-bg py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.expect}</h2>
            <ol className="mt-7 max-w-[760px]">
              {expect.map((x, k) => (
                <li key={x.i} className="relative pb-[26px] pl-[60px] text-[16.5px] leading-[1.55] text-ink last:pb-0">
                  <span className="absolute left-0 top-[-6px] grid h-10 w-10 place-items-center rounded-[8px] bg-accent font-heading text-[17px] font-extrabold text-accentFg" aria-hidden="true">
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
        <section className="rv relative overflow-hidden bg-bgSoft py-14 text-center sm:py-[92px]">
          <svg
            viewBox="0 0 400 400"
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 w-[760px] max-w-[120%] -translate-x-1/2 -translate-y-1/2 text-accent opacity-[0.13]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          >
            <circle cx="200" cy="200" r="70" />
            <circle cx="200" cy="200" r="118" />
            <circle cx="200" cy="200" r="166" />
            <circle cx="200" cy="200" r="198" />
          </svg>
          <div className="relative mx-auto max-w-[760px] px-5 sm:px-6">
            <div className="flex items-center justify-center gap-2.5 text-[11.5px] font-semibold uppercase leading-none tracking-[0.26em] text-accent">
              <span className="h-[3px] w-7 shrink-0 rounded-sm" style={{ background: GOLD_BAR }} aria-hidden="true" />
              {W.areasEyebrow}
            </div>
            <h2 className="mt-4 font-heading text-[clamp(30px,3.6vw,42px)] font-extrabold leading-[1.04] tracking-[-0.016em] text-ink">{W.areas}</h2>
            <ul className="mt-[30px] flex flex-wrap items-center justify-center gap-y-2.5">
              {areas.map((x, k) => (
                <li key={x.i} className="flex items-center">
                  {k > 0 && <span className="mx-4 h-[5px] w-[5px] shrink-0 rounded-full bg-accent" aria-hidden="true" />}
                  <span className="text-[14.5px] font-semibold leading-none text-inkSoft">
                    <E p={`services.items.${n}.areas.${x.i}`}>{x.text}</E>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* {Service} in nearby towns: the town + service pages the site has, hidden until one exists. */}
      <ServiceNearbyTowns content={content} s={s} look={blockLook('bg-bgSoft')} />

      {questions.length > 0 && (
        <section
          id="questions"
          className="rv scroll-mt-20 py-14 sm:py-[92px]"
          style={{ background: 'color-mix(in srgb, var(--bg) 93%, var(--ink))' }}
        >
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <div className="mx-auto max-w-[620px] text-center">
              <Cap center />
              <h2 className={H2}>{W.questions}</h2>
            </div>
            <div className="mx-auto mt-10 max-w-[820px] border-t border-rule">
              {questions.map((f, k) => (
                <details key={f.path} open={k === 0} className="group border-b border-rule">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-[18px] px-1 py-6 text-[16.5px] font-bold leading-[1.3] text-ink transition-colors duration-200 hover:text-accent group-open:text-accent [&::-webkit-details-marker]:hidden">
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

      {review && (
        <section className="rv bg-bgSoft py-16 lg:py-[88px]">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <div className="grid items-stretch gap-[22px]">
              {review && (
                <figure className={`flex flex-col rounded-[12px] p-6 sm:p-7 lg:p-10 ${GLASS} ${linkedCard(review)}`}>
                  {review.stars && <div className="text-[17px] tracking-[3px] text-accent mb-4" aria-hidden="true">{'★'.repeat(review.stars)}</div>}
                  <blockquote className="flex-1 font-heading text-[18px] font-medium leading-[1.55] tracking-[-0.012em] text-ink sm:text-[19px]">
                    <E p={`${review.path}.q`}>{review.q}</E>
                  </blockquote>
                  <figcaption className={`mt-6 flex items-center gap-[13px] border-t pt-5 ${HAIR}`}>
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full font-heading text-[18px] font-extrabold text-accentFg"
                      style={{ background: GOLD_MARK }}
                      aria-hidden="true"
                    >
                      {review.a.charAt(0).toUpperCase()}
                    </span>
                    <span>
                      <b className="block text-[14.5px] font-semibold leading-[1.2] text-ink"><E p={`${review.path}.a`}>{review.a}</E></b>
                      {review.r && <small className="text-[12.5px] text-inkSoft">{review.r}</small>}
                    </span>
                  </figcaption>
                  <ReviewCardLink review={review} className="mt-4 text-[13px] text-accent" />
                </figure>
              )}
            </div>
            {/* The section has no heading: the link to all reviews follows the review. */}
            <ProfileReviewsLink extensions={content.extensions} className="text-[13.5px] text-accent" wrap="mt-6" />
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="rv bg-bg py-16 sm:py-24">
          <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
            <Cap />
            <h2 className={H2}>{W.related}</h2>
            <ul className="rv-stagger mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-[22px]">
              {related.map((r) => {
                const d = str(r.item.d);
                const from = str(r.item.priceFrom);
                return (
                  <li key={r.slug} className="flex">
                    <a
                      href={r.href!}
                      className={`group flex w-full flex-col rounded-[12px] p-6 transition-[border-color,background-color,transform] duration-300 hover:-translate-y-[3px] hover:border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] hover:bg-[color:color-mix(in_srgb,var(--ink)_6%,transparent)] sm:p-7 ${GLASS}`}
                    >
                      <span className="mb-5 grid h-[44px] w-[44px] place-items-center rounded-[10px] border border-[color:color-mix(in_srgb,var(--accent)_40%,transparent)] text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-accentFg">
                        <Ico p={`services.items.${r.index}.icon`} icon={serviceIcon(str(r.item.icon) || undefined, r.tag || undefined)} size={21} />
                      </span>
                      <b className="block font-heading text-[20px] font-extrabold leading-[1.2] tracking-[-0.016em] text-ink">
                        <E p={`services.items.${r.index}.t`}>{r.t}</E>
                      </b>
                      {d && (
                        <span className="mt-2.5 block text-[14.5px] leading-[1.65] text-inkSoft">
                          <E p={`services.items.${r.index}.d`}>{d}</E>
                        </span>
                      )}
                      {(from || r.tag) && (
                        <span className="mt-auto block pt-5">
                        <span className={`flex items-baseline justify-between gap-3 border-t pt-5 ${HAIR}`}>
                          {from ? (
                            <span className="font-heading text-[20px] font-extrabold leading-none tracking-[-0.02em] text-ink">
                              <E p={`services.items.${r.index}.priceFrom`}>{from}</E>
                              <small
                                className="mt-1 block font-sans text-[11px] font-semibold uppercase leading-none tracking-[0.14em]"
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
                      )}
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
