'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarContact — Lawn Plan bar (canvas approved 2026-11-28). Two columns split by a thin line:
// the details as rows split by hairlines (the phone set large, the email, the address the site may
// show), and the shared LeadForm in a soft square panel under Lawn's own heading (finalCta.cta).
//
// The hero's "See my price →" links here with ?frequency=<key>, exactly as LawnHero does for
// LawnContact (D8): the key is mapped through a FIXED WHITELIST (never the raw param echoed) to the
// same words LawnContact uses, which seed the form's message. useSearchParams needs a Suspense
// boundary, so only the form is wrapped; the fallback is the unprefilled form. The whitelist is a
// copy, not an import: a client repo carries only its own template's components
// (lawn-planbar-template.test.mjs holds the two equal).
// ─────────────────────────────────────────────────────────────────────────────
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { EnvelopeSimple, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { LeadForm, type LeadMode } from '@/lib/LeadForm';
import { starterFormHeading } from '@/lib/starterForm';
import { leadModeFor } from '@/lib/leadMode';
import { displayAddress } from '@/lib/serviceLinks';

export const meta = {
  id: 'lawn-planbar-contact',
  category: 'contact',
  label: 'Lawn / Plan bar contact',
  consumes: ['finalCta.cta', 'hero.formLabel', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'extensions.contactDetails', 'extensions.serviceAreaBusiness'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

/** Whitelisted frequency -> prefill text, LawnContact's words. Never derive this from the raw param. */
export const FREQUENCY_MESSAGES: Record<string, string> = {
  weekly: 'Weekly mowing',
  biweekly: 'Bi-weekly mowing',
  onetime: 'One-time cleanup',
};

/** `prefill`: lawn care's own mowing plans fill the message; another trade's client gets none. */
function ContactForm({ mode, ctaLabel, prefill }: { mode: LeadMode; ctaLabel: React.ReactNode; prefill: boolean }) {
  const params = useSearchParams();
  const initialMessage = prefill ? FREQUENCY_MESSAGES[params.get('frequency') ?? ''] ?? '' : '';
  return <LeadForm mode={mode} withMessage initialMessage={initialMessage} surface="light" className="mt-4" submitLabel={ctaLabel} />;
}

export default function LawnPlanBarContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  // A service-area business never shows its street (Google Business Profile rule).
  const address = displayAddress(content);
  const row = 'flex min-w-0 items-center gap-4 border-b border-rule py-[22px]';
  const icon = 'shrink-0 text-[color:var(--accent-text)]';

  return (
    <section id="contact" className="border-t border-rule bg-bg">
      <div className="mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12">
        <div className="min-w-0 pt-10 lg:py-[72px] lg:pr-14">
          <div className="border-t border-rule text-[17px] text-ink sm:text-[19px]">
            <a href={brand.phoneHref} className={`${row} font-heading text-[clamp(30px,3.4vw,42px)] font-extrabold leading-none tracking-[-0.03em] text-[color:var(--accent-text)]`}>
              <Phone size={26} weight="fill" className={icon} aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`${row} break-all font-bold transition-colors hover:text-[color:var(--accent-text)]`}>
                <EnvelopeSimple size={20} weight="bold" className={icon} aria-hidden="true" />
                <E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (mapsUrl ? (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} font-bold transition-colors hover:text-[color:var(--accent-text)]`}>
                <MapPin size={20} weight="fill" className={icon} aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </a>
            ) : (
              <div className={`${row} font-bold`}>
                <MapPin size={20} weight="fill" className={icon} aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 py-10 lg:border-l lg:border-rule lg:py-[72px] lg:pl-14">
          <div className="bg-bgSoft p-5 sm:p-9 [&_button]:rounded-none [&_input]:rounded-none [&_textarea]:rounded-none">
            <h2 className="font-heading text-[26px] font-extrabold tracking-[-0.02em] text-ink sm:text-[28px]">
              {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
            </h2>
            <Suspense fallback={<LeadForm mode={mode} withMessage surface="light" className="mt-4" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />}>
              <ContactForm mode={mode} prefill={isOwnTrade(content, 'Lawn Care')} ctaLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
