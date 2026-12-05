'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesFooter — the Car detailing Lanes footer (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28): on the white under a hairline, the page's rows-and-rules language
// to the end. The brand column (mark or wordmark, tagline, blurb, the client's trust badges, "Find us
// on"), the client's link columns, the contact column, and the legal row under a hairline.
//
// Contracts kept from DetailFooter: "Find us on" lists the client's own profiles (Google first,
// rel="me", hidden when none), with the official Google and LinkedIn marks through lib/officialMarks
// (the white pill, ringed here so it reads on white) and every other brand's mark from lib/brandMarks;
// a service-area business never shows its street (displayAddress); opening hours from extensions.hours;
// "& insured" only for a client marked insured. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import {
  Phone, EnvelopeSimple, MapPin, Clock,
  SealCheck, HouseLine, GlobeSimple,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { hasReviewFunnel } from '@/lib/leadMode';
import { E } from '@/lib/editable';
import { isInsured } from '@/lib/insured';
import { BrandBox, AgencyCredit, Copyright } from '@/lib/BrandBox';
import { logoUrl } from '@/lib/brandChrome';
import { displayAddress, profileLinks, footerColumns, type ProfileKind } from '@/lib/serviceLinks';
import { BrandMark, brandMarkFor } from '@/lib/brandMarks';
import { OfficialMark, officialMarkFor, GOOGLE_PILL_CLASS, markClearSpace, onPill } from '@/lib/officialMarks';

/** D11 heading, approved word for word by Xander on 2026-11-10. */
const FIND_US_ON = 'Find us on';
/** The plain symbol for a profile with no brand mark (lib/officialMarks.tsx says which have one). */
const PROFILE_SYMBOL: Partial<Record<ProfileKind, Icon>> = { google: MapPin, bbb: SealCheck, angi: HouseLine };

export const meta = {
  id: 'detail-lanes-footer',
  category: 'footer',
  label: 'Car Detailing Lanes / Footer',
  consumes: ['images.footer.logoImage', 'images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'brand.license', 'extensions.insured', 'footer.blurb', 'extensions.trustBadges', 'extensions.profiles', 'extensions.serviceAreaBusiness', 'extensions.hours', 'brand.long', 'services.items', 'servicePages', 'nav'],
  sharedDeps: ['@/lib/brandMarks', '@/lib/officialMarks', '@/lib/BrandBox', '@/lib/brandChrome', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/insured', '@/lib/leadMode'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesFooter({ content = CONTENT }: { content?: SiteContent }) {
  // The wordmark stands in for the text name (Xander, 2026-11-19); BrandBox draws it.
  const wordmark = Boolean(logoUrl(content));
  const { footer, brand, extensions } = content;
  const badges = extensions.trustBadges ?? [];
  const profiles = profileLinks(content);
  const address = displayAddress(content);
  const hours = Object.entries(extensions.hours ?? {}).filter(([d, h]) => d.trim() && h?.trim());
  // The common shape is { all: "Mon to Fri 8am to 5pm" }: "all" is a key, not a label, so it isn't shown.
  const isAllDays = (d: string) => /^all$/i.test(d.trim());
  const col = 'block py-[5px] text-[15px] text-inkSoft transition-colors hover:text-[color:var(--accent-text)]';
  const head = 'mb-3.5 font-sans text-[13px] font-semibold uppercase tracking-[0.12em] text-ink';
  const icon = 'mt-0.5 shrink-0 text-[color:var(--accent-text)]';

  return (
    <footer className="border-t border-rule bg-bg pb-8 pt-16 text-inkSoft sm:pt-20">
      <div className="mx-auto max-w-[1248px] px-5 text-center sm:px-8 md:text-left lg:px-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.7fr_1fr_1fr_1.15fr] lg:gap-12">
          <div className="md:col-span-2 lg:col-span-1">
            <a href="/" className={`flex ${wordmark ? 'flex-col items-center gap-2 md:items-start' : 'items-center justify-center gap-[11px] md:justify-start'} text-ink`}>
              <BrandBox content={content} mark="wordmark" radius="rounded-[4px]" />
              <span className="font-heading text-[21px] font-bold leading-[1.1] tracking-[-0.02em] empty:hidden">
                {!wordmark && <E p="brand.name">{brand.name}</E>}
                {brand.tagline && <small className="mt-1 block font-sans text-[13px] font-normal tracking-normal text-inkSoft"><E p="brand.tagline">{brand.tagline}</E></small>}
              </span>
            </a>
            <p className="mt-4 max-w-[38ch] text-[15px] leading-[1.6] mx-auto md:mx-0"><E p="footer.blurb">{footer.blurb}</E></p>
            {badges.length > 0 && (
              <div className="mt-[18px] flex flex-wrap justify-center gap-2 md:justify-start">
                {badges.map((b, i) => (
                  <span key={b} className="rounded-[4px] border border-rule px-[11px] py-1.5 text-[11.5px] font-semibold uppercase tracking-[0.12em] text-ink">
                    <E p={`extensions.trustBadges.${i}`}>{b}</E>
                  </span>
                ))}
              </div>
            )}
            {profiles.length > 0 && (
              <div className="mt-6">
                <h4 className={head.replace('mb-3.5', 'mb-3')}>{FIND_US_ON}</h4>
                <ul className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                  {profiles.map((pr) => {
                    const mark = brandMarkFor(pr);
                    const official = officialMarkFor(pr);
                    const pill = official ? onPill(official) : false;
                    const Ic = PROFILE_SYMBOL[pr.kind] ?? GlobeSimple;
                    return (
                      <li key={pr.path}>
                        <a
                          href={pr.url}
                          rel="me noopener"
                          target="_blank"
                          className={pill ? `${GOOGLE_PILL_CLASS} rounded-[4px] ring-1 ring-rule` : 'flex items-center gap-2 rounded-[4px] border border-rule px-3 py-1.5 text-[13px] font-semibold text-ink transition-colors hover:border-accent'}
                          style={pill && official ? markClearSpace(official) : undefined}
                        >
                          {official ? <OfficialMark id={official} surface="light" /> : mark ? <BrandMark id={mark} size={15} /> : <Ic size={15} weight="fill" className="text-[color:var(--accent-text)]" aria-hidden="true" />}
                          {pr.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {footerColumns(content).map((c, ci) => (
            <div key={c.h || ci}>
              <h4 className={head}>{c.h}</h4>
              {c.links.map((l, li) => (
                <a key={l.href + li} href={l.href} className={col}><E p={l.path}>{l.label}</E></a>
              ))}
            </div>
          ))}

          <div className="min-w-0">
            <h4 className={head}>Contact</h4>
            <a href={brand.phoneHref} className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] font-heading text-[18px] font-bold tracking-[-0.01em] text-ink transition-colors hover:text-[color:var(--accent-text)]">
              <Phone size={16} weight="fill" className={`${icon} mt-1`} aria-hidden="true" /><E p="brand.phone">{brand.phone}</E>
            </a>
            {brand.email && (
              <a href={`mailto:${brand.email}`} className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15px] text-inkSoft transition-colors [overflow-wrap:anywhere] hover:text-ink">
                <EnvelopeSimple size={16} weight="bold" className={icon} aria-hidden="true" /><E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (
              <span className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15px] text-inkSoft">
                <MapPin size={16} weight="fill" className={icon} aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </span>
            )}
            {hours.length > 0 && (
              <div className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15px] text-inkSoft">
                <Clock size={16} weight="fill" className={icon} aria-hidden="true" />
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {hours.map(([d, h]) => (
                    <div key={d} className="contents">
                      {!isAllDays(d) && <dt className="text-ink">{d}</dt>}
                      <dd className={isAllDays(d) ? 'col-span-2' : undefined}><E p={`extensions.hours.${d}`}>{h}</E></dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-4 border-t border-rule pt-6 text-[13.5px] md:justify-between">
          <span><Copyright content={content} /></span>
          {/* Every site publishes /privacy (Terms of Service 7.2, 2026-11-16). */}
          <a href="/privacy" className="transition-colors hover:text-ink">Privacy Policy</a>
          {/* The customer review funnel at /review: Pro and above only (2026-12-03). */}
          {hasReviewFunnel(content._meta?.selectedPlan) && <a href="/review" className="transition-colors hover:text-ink">Leave a review</a>}
          <AgencyCredit />
          {/* "& insured" only for a client marked insured (lib/insured.ts, 2026-11-14). */}
          {brand.license && <span>{isInsured(content) ? 'Licensed & insured' : 'Licensed'} · {brand.license}</span>}
        </div>
      </div>
    </footer>
  );
}
