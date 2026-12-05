'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonContact — Roofing Horizon (canvas approved 2026-11-28, Contact page). The phone set
// large in the readable accent, then the email, the address the site may show and the opening hours
// under a heavy rule; beside them the full lead form with its message box on a white card. This
// form is the page's form, so the section marks the page (data-horizon-noform) and the page
// header's docked form steps aside (RoofingHorizonPageHeader's rule).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { displayAddress } from '@/lib/serviceLinks';

export const meta = {
  id: 'roofing-horizon-contact',
  category: 'contact',
  label: 'Roofing / Horizon contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'hero.formNote', 'hero.formLabel',
    'extensions.contactDetails', 'extensions.hours', 'extensions.serviceAreaBusiness',
  ],
  sharedDeps: ['@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function RoofingHorizonContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  // Roofing's own form words for a roofing client; the client's own for anyone else.
  const own = isOwnTrade(content, 'Roofing');
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const address = displayAddress(content);
  const hours = Object.entries(extensions.hours ?? {}).filter(([d, h]) => d.trim() && h?.trim());
  const isAllDays = (d: string) => /^all$/i.test(d.trim());
  const row = 'block border-b border-rule py-[18px] text-[18px] font-semibold text-ink lg:text-[19px]';

  return (
    <section id="contact" data-horizon-noform="" className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto grid max-w-[1280px] items-start gap-12 px-5 sm:px-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-[72px] lg:px-12">
        <div className="min-w-0">
          <a href={brand.phoneHref} className="block font-heading text-[clamp(38px,4vw,60px)] font-extrabold leading-none tracking-[-0.02em] text-[color:var(--accent-text)]">
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <div className="mt-8 border-t-2 border-ink">
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`${row} break-all transition-colors hover:text-[color:var(--accent-text)]`}>
                <E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (mapsUrl ? (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} transition-colors hover:text-[color:var(--accent-text)]`}>
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </a>
            ) : (
              <p className={row}>{address === brand.address ? <E p="brand.address">{brand.address}</E> : address}</p>
            ))}
            {hours.length > 0 && (
              <dl className={`${row} grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 font-medium`}>
                {hours.map(([d, h]) => (
                  <div key={d} className="contents">
                    {!isAllDays(d) && <dt className="font-bold">{d}</dt>}
                    <dd className={isAllDays(d) ? 'col-span-2' : undefined}><E p={`extensions.hours.${d}`}>{h}</E></dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>

        <div className="shadow-brand-3 w-full rounded-[10px] border border-rule bg-bg p-6 sm:p-9">
          <h2 className="font-heading text-[27px] font-extrabold leading-[1.08] tracking-[-0.01em] text-ink lg:text-[30px]">
            {mode === 'email' || !own ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : 'Storm damage?'}
          </h2>
          <p className="mt-2 text-[15.5px] leading-[1.5] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm
            mode={mode}
            withMessage
            surface="light"
            className="mt-6"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
          />
        </div>
      </div>
    </section>
  );
}
