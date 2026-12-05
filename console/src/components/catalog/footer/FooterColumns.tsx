'use client';
import type { CSSProperties } from 'react';
import { PhoneCall, Envelope, MapPin } from '@phosphor-icons/react';
import { BrandMark, brandMarkFor } from '@/lib/brandMarks';
import { OfficialMark, officialMarkFor, googleClearSpace } from '@/lib/officialMarks';
import { CONTENT, type SiteContent } from '@/data/site';
import { hasReviewFunnel } from '@/lib/leadMode';
import FindUsOn from '@/lib/FindUsOn';
import { displayAddress, footerColumns } from '@/lib/serviceLinks';
import { E } from '@/lib/editable';
import { BrandBox, AgencyCredit, Copyright } from '@/lib/BrandBox';
import { logoUrl } from '@/lib/brandChrome';
import { skinClasses, type SkinId } from '@/lib/skins';

export const meta = {
  id: 'footer-columns',
  category: 'footer',
  label: 'Footer / Columns',
  consumes: ['images.footer.logoImage', 'images.nav.logoImage', 'brand.name', 'brand.long', 'brand.license', 'brand.established', 'brand.address', 'brand.phone', 'brand.phoneHref', 'brand.email', 'footer.blurb', 'footer.social', 'footer.legalLinks', 'services.items', 'servicePages', 'nav'],
  sharedDeps: ['@/lib/brandMarks', '@/lib/officialMarks', '@/lib/BrandBox', '@/lib/brandChrome', '@phosphor-icons/react', '@/lib/skins', '@/lib/leadMode'],
  skins: ['inverted', 'default'],
  /** Structural archetype, from src/lib/archetypes.ts. Unique within the category. */
  archetype: 'column-grid',
  /** True if this component owns a SIGNATURE motion moment (a scroll-linked transform, a pin,
   *  a count-up). Decision 26 budgets these per PAGE, not per section: at most two on a page,
   *  enforced by console/test/page-rhythm.test.mjs. Micro-reveals are free and do not count. */
  signature: false,
} as const;

export default function FooterColumns({
  content = CONTENT,
  skin = 'inverted',
}: {
  content?: SiteContent;
  skin?: SkinId;
}) {
  // The wordmark stands in for the text name (Xander, 2026-11-19); BrandBox draws it.
  const wordmark = Boolean(logoUrl(content));
  const s = skinClasses(skin);
  const { brand, footer } = content;
  const cols = footerColumns(content);
  return (
    // No `border-t`. The surface change is what separates the footer from the section above
    // it now; a hairline on top of a surface change is the belt-and-braces the recomposition
    // removed everywhere else (SPEC §1).
    <footer className={`${s.section} px-5 pb-6 pt-12 sm:px-6 lg:pt-14`}>
      <div className="mx-auto max-w-6xl">
        <div
          className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[var(--footer-cols)]"
          style={{ '--footer-cols': `1.5fr 1fr${cols.length > 0 ? ` repeat(${cols.length},1fr)` : ''}` } as CSSProperties}
        >
          {/* Company */}
          <div className="text-center sm:text-left">
            <div className="flex items-center justify-center gap-3 sm:justify-start">
              <BrandBox content={content} mark="wordmark" radius="rounded-md" />
              {!wordmark && <p className={`font-heading text-lg font-bold ${s.heading}`}><E p="brand.long">{brand.long}</E></p>}
            </div>
            {brand.established && (
              <p className={`mt-1 text-sm ${s.body}`}><E p="brand.established">{brand.established}</E></p>
            )}
            {brand.license && (
              <p className={`mt-1 text-sm ${s.body}`}>Lic. <E p="brand.license">{brand.license}</E></p>
            )}
            {footer.blurb && (
              <p className={`mt-3 max-w-xs text-sm leading-relaxed mx-auto sm:mx-0 ${s.body}`}><E p="footer.blurb">{footer.blurb}</E></p>
            )}
            <FindUsOn content={content} />
            {footer.social.length > 0 && (
              <div className="mt-4 flex items-center justify-center gap-3 sm:justify-start">
                {footer.social.map((soc, si) => {
                  // The brand's own mark (lib/brandMarks.tsx), by its name or its address. A mark is
                  // never re-tinted, so its link dims on hover instead of taking the accent.
                  // Google's G (a Business Profile link only) and LinkedIn's bug as the platforms publish
                  // them: never dimmed or tinted. The G sits on white with its own width of clear space.
                  const official = officialMarkFor({ kind: soc.label, url: soc.href });
                  const mark = official ? null : brandMarkFor({ kind: soc.label, url: soc.href });
                  return (
                    <a key={soc.label} href={soc.href} target="_blank" rel="noopener noreferrer"
                      aria-label={soc.label}
                      className={official === 'google' ? 'block rounded-md bg-white' : official ? 'block' : mark ? `${s.body} transition-opacity hover:opacity-70` : `${s.body} transition-colors hover:text-accent`}
                      style={official === 'google' ? { padding: googleClearSpace()?.padding } : undefined}>
                      {official ? <OfficialMark id={official} surface="any" /> : mark ? <BrandMark id={mark} size={18} /> : <span className="text-xs"><E p={`footer.social.${si}.label`}>{soc.label}</E></span>}
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contact */}
          <div>
            <p className={`font-bold ${s.heading}`}>Contact</p>
            <div className="mt-2.5 space-y-1 text-[15px]">
              {/* The number is the one link in the footer worth finding at a glance, so it
                  is set larger and heavier than its neighbours rather than being one more
                  row in a list. min-h-11 keeps every row above the tap-target floor. */}
              <a
                href={brand.phoneHref}
                className={`flex min-h-11 items-center justify-center gap-2 text-[19px] font-extrabold tracking-[-0.01em] sm:justify-start ${s.heading} hover:text-accent`}
              >
                <PhoneCall size={19} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
                <E p="brand.phone">{brand.phone}</E>
              </a>
              {brand.email && (
                <a href={`mailto:${brand.email}`} className={`flex min-h-11 items-center justify-center gap-2 sm:justify-start ${s.body} hover:text-accent`}>
                  <Envelope size={17} className="shrink-0 text-accent" aria-hidden="true" />
                  <E p="brand.email">{brand.email}</E>
                </a>
              )}
              {brand.address && (
                <div className={`flex items-start justify-center gap-2 py-2 sm:justify-start ${s.body}`}>
                  <MapPin size={17} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                  <E p="brand.address">{displayAddress(content)}</E>
                </div>
              )}
            </div>
          </div>

          {/* Footer columns from schema */}
          {cols.map((col) => (
            <div key={col.h}>
              <p className={`font-semibold ${s.heading}`}>{col.h}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className={`text-sm ${s.body} transition-colors hover:text-accent`}>
                      <E p={link.path}>{link.label}</E>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom strip */}
        <div className={`mt-8 flex flex-wrap items-center justify-center gap-2 border-t sm:justify-between ${s.rule} pt-6 text-xs ${s.body}`}>
          <p><Copyright content={content} /></p>
          <AgencyCredit />
          <div className="flex gap-4">
            {/* Every site publishes /privacy (Terms of Service 7.2, 2026-11-16): a "Privacy Policy"
                entry points there (the presets shipped it as "#"), and one is added when absent. */}
            {footer.legalLinks.map((l, li) => (
              <a key={l.label} href={/privacy/i.test(l.label) ? '/privacy' : l.href} className="hover:text-accent"><E p={`footer.legalLinks.${li}.label`}>{l.label}</E></a>
            ))}
            {!footer.legalLinks.some((l) => /privacy/i.test(l.label)) && (
              <a href="/privacy" className="hover:text-accent">Privacy Policy</a>
            )}
            {/* The customer review funnel at /review: Pro and above only (2026-12-03). */}
            {hasReviewFunnel(content._meta?.selectedPlan) && <a href="/review" className="hover:text-accent">Leave a review</a>}
          </div>
        </div>
      </div>
    </footer>
  );
}
