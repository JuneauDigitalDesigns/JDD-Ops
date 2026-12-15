'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarFooter — Lawn Plan bar (canvas approved 2026-11-28). Light, like the rest of the page:
// a hairline above it, then columns split by thin vertical lines, square corners. The name with the
// tagline, the blurb, the client's badges and "Find us on" profiles; the client link columns from
// footerColumns; the derived Contact column (phone, email, the address the site may show, opening
// hours); the copyright, Privacy Policy, the agency credit and the licence line. The same data and
// words as every trade footer. On this light ground the official marks use their light-ground
// files (LinkedIn's blue bug). Colours are palette tokens.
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
/** The plain symbol for a profile with no brand mark: BBB, Angi, anything else, and a Google
 *  Business Profile or LinkedIn until its official file is vendored (lib/officialMarks.tsx). */
const PROFILE_SYMBOL: Partial<Record<ProfileKind, Icon>> = { google: MapPin, bbb: SealCheck, angi: HouseLine };

export const meta = {
  id: 'lawn-planbar-footer',
  category: 'footer',
  label: 'Lawn / Plan bar footer',
  consumes: ['images.footer.logoImage', 'images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'brand.license', 'extensions.insured', 'footer.blurb', 'extensions.trustBadges', 'extensions.profiles', 'extensions.serviceAreaBusiness', 'extensions.hours', 'brand.long', 'services.items', 'servicePages', 'nav'],
  sharedDeps: ['@/lib/brandMarks', '@/lib/officialMarks', '@/lib/BrandBox', '@/lib/brandChrome', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/insured', '@/lib/leadMode'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function LawnPlanBarFooter({ content = CONTENT }: { content?: SiteContent }) {
  // The wordmark stands in for the text name (Xander, 2026-11-19); BrandBox draws it.
  const wordmark = Boolean(logoUrl(content));
  const { footer, brand, extensions } = content;
  const badges = extensions.trustBadges ?? [];
  // "Find us on" (D11): the client's own profiles, Google first; hidden when there are none.
  // rel="me" ties the profile to the site; no nofollow on the business's own profiles.
  const profiles = profileLinks(content);
  // A service-area business never shows its street (Google Business Profile rule).
  const address = displayAddress(content);
  const hours = Object.entries(extensions.hours ?? {}).filter(([d, h]) => d.trim() && h?.trim());
  // The common shape is { all: "Mon to Fri 8am to 5pm" }: "all" is a key, not a label, so it isn't shown.
  const isAllDays = (d: string) => /^all$/i.test(d.trim());
  const col = 'block py-[5px] text-[15.5px] text-inkSoft transition-colors hover:text-[color:var(--accent-text)]';
  const head = 'mb-3.5 text-[12.5px] font-bold uppercase tracking-[0.13em] text-ink';
  // Columns split by thin vertical lines from 1024 wide; stacked rows under a hairline below that.
  const cell = 'min-w-0 py-8 max-lg:border-t max-lg:border-rule lg:border-l lg:border-rule lg:px-8 lg:py-16 lg:first:border-l-0 lg:first:pl-0 lg:last:pr-0';

  return (
    <footer className="border-t border-rule bg-bg pb-8 text-inkSoft">
      <div className="mx-auto max-w-[1280px] px-5 text-center sm:px-8 md:text-left lg:px-12">
        <div className="grid md:grid-cols-2 md:gap-x-8 lg:grid-cols-[1.3fr_0.9fr_0.9fr_1.6fr] lg:gap-x-0">
          {/* Brand */}
          <div className={`${cell} max-lg:border-t-0 md:col-span-2 lg:col-span-1`}>
            <a href="/" className={`flex ${wordmark ? 'flex-col items-center gap-2 md:items-start' : 'items-center justify-center gap-[11px] md:justify-start'} text-ink`}>
              <BrandBox content={content} mark="wordmark" radius="rounded-none" />
              <span className="font-heading text-[26px] font-extrabold leading-[1.05] tracking-[-0.02em] empty:hidden">
                {!wordmark && <E p="brand.name">{brand.name}</E>}
                {brand.tagline && <small className="mt-1 block font-sans text-[12px] font-medium tracking-[0.02em] text-inkSoft"><E p="brand.tagline">{brand.tagline}</E></small>}
              </span>
            </a>
            <p className="mt-4 max-w-[36ch] text-[15.5px] leading-[1.6] text-inkSoft mx-auto md:mx-0"><E p="footer.blurb">{footer.blurb}</E></p>
            {badges.length > 0 && (
              <div className="mt-[18px] flex flex-wrap justify-center gap-2 md:justify-start">
                {badges.map((b, i) => (
                  <span key={b} className="border border-rule px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-ink">
                    <E p={`extensions.trustBadges.${i}`}>{b}</E>
                  </span>
                ))}
              </div>
            )}
            {profiles.length > 0 && (
              <div className="mt-6">
                <h4 className={head}>{FIND_US_ON}</h4>
                <ul className="flex flex-wrap items-center justify-center gap-2 md:justify-start">
                  {profiles.map((pr) => {
                    const mark = brandMarkFor(pr);
                    // Google's G and LinkedIn's bug as the platforms publish them; a Google link is a white pill
                    // with the G's own width of clear space around it (lib/officialMarks.tsx).
                    const official = officialMarkFor(pr);
                    const pill = official ? onPill(official) : false;
                    const Ic = PROFILE_SYMBOL[pr.kind] ?? GlobeSimple;
                    return (
                      <li key={pr.path}>
                        <a
                          href={pr.url}
                          rel="me noopener"
                          target="_blank"
                          className={pill ? `${GOOGLE_PILL_CLASS} border border-rule` : 'flex items-center gap-2 border border-rule px-3 py-1.5 text-[13px] font-semibold text-inkSoft transition-colors hover:border-accent hover:text-ink'}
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

          {/* Client link columns */}
          {footerColumns(content).map((c, ci) => (
            <div key={c.h || ci} className={cell}>
              <h4 className={head}>{c.h}</h4>
              {c.links.map((l, li) => (
                <a key={l.href + li} href={l.href} className={col}><E p={l.path}>{l.label}</E></a>
              ))}
            </div>
          ))}

          {/* Derived contact column */}
          <div className={cell}>
            <h4 className={head}>Contact</h4>
            <a href={brand.phoneHref} className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] font-heading text-[20px] font-extrabold tracking-[-0.01em] text-ink transition-colors hover:text-[color:var(--accent-text)]">
              <Phone size={17} weight="fill" className="mt-1 shrink-0 text-[color:var(--accent-text)]" aria-hidden="true" /><E p="brand.phone">{brand.phone}</E>
            </a>
            {brand.email && (
              <a href={`mailto:${brand.email}`} className="flex items-start justify-center gap-[9px] md:justify-start [overflow-wrap:anywhere] py-[5px] text-[15.5px] text-inkSoft transition-colors hover:text-[color:var(--accent-text)]">
                <EnvelopeSimple size={16} weight="bold" className="mt-0.5 shrink-0 text-[color:var(--accent-text)]" aria-hidden="true" /><E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (
              <span className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15.5px] text-inkSoft">
                <MapPin size={16} weight="fill" className="mt-0.5 shrink-0 text-[color:var(--accent-text)]" aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </span>
            )}
            {hours.length > 0 && (
              <div className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15.5px] text-inkSoft">
                <Clock size={16} weight="fill" className="mt-0.5 shrink-0 text-[color:var(--accent-text)]" aria-hidden="true" />
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {hours.map(([d, h]) => (
                    <div key={d} className="contents">
                      {!isAllDays(d) && <dt className="font-semibold text-ink">{d}</dt>}
                      <dd className={isAllDays(d) ? 'col-span-2' : undefined}><E p={`extensions.hours.${d}`}>{h}</E></dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-rule">
        <div className="mx-auto flex max-w-[1280px] flex-wrap justify-center gap-4 px-5 pt-[22px] text-[13.5px] text-inkSoft sm:px-8 md:justify-between lg:px-12">
          <span><Copyright content={content} /></span>
          {/* Every site publishes /privacy (Terms of Service 7.2, 2026-11-16). */}
          <a href="/privacy" className="transition-colors hover:text-[color:var(--accent-text)]">Privacy Policy</a>
          {/* The customer review funnel at /review: Pro and above only (2026-12-03). */}
          {hasReviewFunnel(content._meta?.selectedPlan) && <a href="/review" className="transition-colors hover:text-[color:var(--accent-text)]">Leave a review</a>}
          <AgencyCredit />
          {/* "& insured" only for a client marked insured (lib/insured.ts, 2026-11-14). */}
          {brand.license && <span>{isInsured(content) ? 'Licensed & insured' : 'Licensed'} · {brand.license}</span>}
        </div>
      </div>
    </footer>
  );
}
