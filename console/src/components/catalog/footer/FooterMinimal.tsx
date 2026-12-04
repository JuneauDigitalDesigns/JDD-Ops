'use client';
import { PhoneCall, Envelope } from '@phosphor-icons/react';
import { BrandMark, brandMarkFor } from '@/lib/brandMarks';
import { OfficialMark, officialMarkFor, googleClearSpace } from '@/lib/officialMarks';
import { CONTENT, type SiteContent } from '@/data/site';
import { hasReviewFunnel } from '@/lib/leadMode';
import FindUsOn from '@/lib/FindUsOn';
import { E } from '@/lib/editable';
import { AgencyCredit, Copyright } from '@/lib/BrandBox';
import { skinClasses, type SkinId } from '@/lib/skins';

export const meta = {
  id: 'footer-minimal',
  category: 'footer',
  label: 'Footer / Minimal',
  consumes: ['brand.name', 'brand.long', 'brand.license', 'brand.phone', 'brand.phoneHref', 'brand.email', 'footer.blurb', 'footer.social', 'footer.legalLinks'],
  sharedDeps: ['@/lib/brandMarks', '@/lib/officialMarks', '@/lib/BrandBox', '@phosphor-icons/react', '@/lib/skins', '@/lib/leadMode'],
  skins: ['default', 'soft', 'inverted'],
  /** Structural archetype, from src/lib/archetypes.ts. Unique within the category. */
  archetype: 'inline-strip',
  /** True if this component owns a SIGNATURE motion moment (a scroll-linked transform, a pin,
   *  a count-up). Decision 26 budgets these per PAGE, not per section: at most two on a page,
   *  enforced by console/test/page-rhythm.test.mjs. Micro-reveals are free and do not count. */
  signature: false,
} as const;

export default function FooterMinimal({
  content = CONTENT,
  skin = 'default',
}: {
  content?: SiteContent;
  skin?: SkinId;
}) {
  const s = skinClasses(skin);
  const { brand, footer } = content;
  return (
    <footer className={`border-t ${s.rule} ${s.section} px-6 py-8`}>
      <div className="mx-auto max-w-6xl space-y-4">
        {/* Top row: blurb + social */}
        <div className="flex flex-wrap items-center justify-center gap-4 sm:justify-between">
          <p className={`text-sm ${s.body}`}><E p="footer.blurb">{footer.blurb}</E></p>
          <FindUsOn content={content} />
          {footer.social.length > 0 && (
            <div className="flex items-center gap-3">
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

        {/* Bottom row: legal + contact */}
        <div className={`flex flex-wrap items-center justify-center gap-4 text-sm sm:justify-between ${s.body}`}>
          <p>
            <Copyright content={content} />
            {brand.license ? <> · Lic. <E p="brand.license">{brand.license}</E></> : ''}
          </p>
          <AgencyCredit />
          <div className="flex flex-wrap items-center gap-4">
            {/* Every site publishes /privacy (Terms of Service 7.2, 2026-11-16): a "Privacy Policy"
                entry points there (the presets shipped it as "#"), and one is added when absent. */}
            {!footer.legalLinks.some((l) => /privacy/i.test(l.label)) && (
              <a href="/privacy" className="hover:text-accent">Privacy Policy</a>
            )}
            {/* The customer review funnel at /review: Pro and above only (2026-12-03). */}
            {hasReviewFunnel(content._meta?.selectedPlan) && <a href="/review" className="hover:text-accent">Leave a review</a>}
            {footer.legalLinks.length > 0 ? (
              footer.legalLinks.map((l, li) => (
                <a key={l.label} href={/privacy/i.test(l.label) ? '/privacy' : l.href} className="hover:text-accent"><E p={`footer.legalLinks.${li}.label`}>{l.label}</E></a>
              ))
            ) : (
              <>
                <a href={brand.phoneHref} className="flex items-center gap-1.5 text-accent hover:underline">
                  <PhoneCall size={14} weight="bold" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
                {brand.email && (
                  <a href={`mailto:${brand.email}`} className="flex items-center gap-1.5 hover:text-accent">
                    <Envelope size={14} />
                    <E p="brand.email">{brand.email}</E>
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
