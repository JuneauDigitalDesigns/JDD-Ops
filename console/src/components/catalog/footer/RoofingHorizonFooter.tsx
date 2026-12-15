'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonFooter — Roofing Horizon (canvas approved 2026-11-28). The template's one dark band
// (the palette's ink panel): the name with the tagline, the blurb, the client's badges and "Find us
// on" profiles; the client link columns from footerColumns; the derived Contact column (phone,
// email, the address the site may show, opening hours); the copyright, Privacy Policy, the agency
// credit and the licence line. The same data and words as RoofingFooter, on Horizon's wider
// 1280 grid with 6px corners and larger type. Colours are palette tokens.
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
  id: 'roofing-horizon-footer',
  category: 'footer',
  label: 'Roofing / Horizon footer',
  consumes: ['images.footer.logoImage', 'images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'brand.license', 'extensions.insured', 'footer.blurb', 'extensions.trustBadges', 'extensions.profiles', 'extensions.serviceAreaBusiness', 'extensions.hours', 'brand.long', 'services.items', 'servicePages', 'nav'],
  sharedDeps: ['@/lib/brandMarks', '@/lib/officialMarks', '@/lib/BrandBox', '@/lib/brandChrome', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/insured', '@/lib/leadMode'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function RoofingHorizonFooter({ content = CONTENT }: { content?: SiteContent }) {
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
  // The common shape is { all: "Mon to Fri 8am to 5pm" }: "all" is a key, not a label, so it isn't shown.
  const col = 'block py-[5px] text-[15.5px] text-onInkSoft transition-colors hover:text-onInk';
  const head = 'mb-3.5 font-sans text-[12.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--accent-2)]';

  return (
    <footer className="bg-inkPanel pb-8 pt-16 text-onInkSoft lg:pt-[72px]">
      <div className="mx-auto max-w-[1280px] px-5 text-center sm:px-8 md:text-left lg:px-12">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.3fr_0.9fr_0.9fr_1.6fr] lg:gap-8">
          {/* Brand */}
          <div className="md:col-span-2 lg:col-span-1">
            <a href="/" className={`flex ${wordmark ? 'flex-col items-center gap-2 md:items-start' : 'items-center justify-center gap-[11px] md:justify-start'} text-onInk`}>
              <BrandBox content={content} mark="wordmark" radius="rounded-[6px]" />
              <span className="font-heading text-[26px] font-extrabold leading-[1.05] tracking-[-0.015em] empty:hidden">
                {!wordmark && <E p="brand.name">{brand.name}</E>}
                {brand.tagline && <small className="mt-1 block font-sans text-[11px] font-medium tracking-[0.04em] text-onInkSoft"><E p="brand.tagline">{brand.tagline}</E></small>}
              </span>
            </a>
            <p className="mt-4 max-w-[34ch] text-[15.5px] leading-[1.6] text-onInkSoft mx-auto md:mx-0"><E p="footer.blurb">{footer.blurb}</E></p>
            {badges.length > 0 && (
              <div className="mt-[18px] flex flex-wrap justify-center gap-2 md:justify-start">
                {badges.map((b, i) => (
                  <span key={b} className="rounded-[6px] border border-ruleInk px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-[0.08em] text-onInkSoft">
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
                          className={pill ? `${GOOGLE_PILL_CLASS} rounded-[6px]` : 'flex items-center gap-2 rounded-[6px] border border-ruleInk px-3 py-1.5 text-[13px] font-semibold text-onInkSoft transition-colors hover:border-accent hover:text-onInk'}
                          style={pill && official ? markClearSpace(official) : undefined}
                        >
                          {official ? <OfficialMark id={official} surface="dark" /> : mark ? <BrandMark id={mark} size={15} /> : <Ic size={15} weight="fill" className="text-accent" aria-hidden="true" />}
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
            <div key={c.h || ci}>
              <h4 className={head}>{c.h}</h4>
              {c.links.map((l, li) => (
                <a key={l.href + li} href={l.href} className={col}><E p={l.path}>{l.label}</E></a>
              ))}
            </div>
          ))}

          {/* Derived contact column */}
          <div className="min-w-0">
            <h4 className={head}>Contact</h4>
            <a href={brand.phoneHref} className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15.5px] text-onInkSoft transition-colors hover:text-onInk">
              <Phone size={16} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><E p="brand.phone">{brand.phone}</E>
            </a>
            {brand.email && (
              <a href={`mailto:${brand.email}`} className="flex items-start justify-center gap-[9px] md:justify-start [overflow-wrap:anywhere] py-[5px] text-[15.5px] text-onInkSoft transition-colors hover:text-onInk">
                <EnvelopeSimple size={16} weight="bold" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (
              <span className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15.5px] text-onInkSoft">
                <MapPin size={16} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </span>
            )}
            {hours.length > 0 && (
              <div className="flex items-start justify-center gap-[9px] md:justify-start py-[5px] text-[15.5px] text-onInkSoft">
                <Clock size={16} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
                  {hours.map(([d, h]) => (
                    <div key={d} className="contents">
                      {!isAllDays(d) && <dt className="font-semibold text-onInk">{d}</dt>}
                      <dd className={isAllDays(d) ? 'col-span-2' : undefined}><E p={`extensions.hours.${d}`}>{h}</E></dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>

        <div className="mt-11 flex flex-wrap justify-center gap-4 border-t border-ruleInk pt-[22px] text-[13px] text-onInkSoft md:justify-between">
          <span><Copyright content={content} /></span>
          {/* Every site publishes /privacy (Terms of Service 7.2, 2026-11-16). */}
          <a href="/privacy" className="transition-colors hover:text-onInk">Privacy Policy</a>
          {/* The customer review funnel at /review: Pro and above only (2026-12-03). */}
          {hasReviewFunnel(content._meta?.selectedPlan) && <a href="/review" className="transition-colors hover:text-onInk">Leave a review</a>}
          <AgencyCredit />
          {/* "& insured" only for a client marked insured (lib/insured.ts, 2026-11-14). */}
          {brand.license && <span>{isInsured(content) ? 'Licensed & insured' : 'Licensed'} · {brand.license}</span>}
        </div>
      </div>
    </footer>
  );
}
