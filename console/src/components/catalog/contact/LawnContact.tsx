'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnContact — premium pass (2026-11-09, approved mockup). Details on the left as a hairline
// list (each icon in the soft green tile the stat ledger uses), the shared LeadForm on the right
// in a 22px-radius card with a brand-tinted shadow. Every colour is a palette token. The form
// POSTs {name, phone|email} to /api/contact; mode is plan-derived (starter -> email,
// growth/enterprise -> phone, D11) so the Retell callback keeps working.
//
// Hero-picker prefill (D8): LawnHero's "See my price →" links here with ?frequency=<key>. The
// key is mapped through a FIXED WHITELIST (never the raw param echoed — this reaches an owner
// email) to a human-readable string, which seeds LeadForm's optional message field. Reading the
// param needs next/navigation's useSearchParams(), which requires a Suspense boundary or it
// de-opts the whole page out of static generation — so only this one inner piece is wrapped,
// not the page. The Suspense fallback is an unprefilled LeadForm, so the form still works
// before hydration and degrades safely if the param is missing or unmapped. Fixed design, no skin.
// ─────────────────────────────────────────────────────────────────────────────
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { LeadForm, type LeadMode } from '@/lib/LeadForm';
import { starterFormHeading } from '@/lib/starterForm';
import { leadModeFor } from '@/lib/leadMode';

export const meta = {
  id: 'lawn-contact',
  category: 'contact',
  label: 'Lawn / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

/** Whitelisted frequency -> prefill text. Never derive this from the raw param string. Exported
 *  so lead-form-prefill.test.mjs can assert the mapping directly, without rendering through
 *  next/navigation's router context (useSearchParams needs one; this plain object doesn't). */
export const FREQUENCY_MESSAGES: Record<string, string> = {
  // No lot size (Xander, 2026-11-27): the old one was a guess about the visitor's yard.
  weekly: 'Weekly mowing',
  biweekly: 'Bi-weekly mowing',
  onetime: 'One-time cleanup',
};

/** `prefill`: lawn care's own mowing plans fill the message; another trade's client gets none. */
function ContactForm({ mode, ctaLabel, prefill }: { mode: LeadMode; ctaLabel: React.ReactNode; prefill: boolean }) {
  const params = useSearchParams();
  const initialMessage = prefill ? FREQUENCY_MESSAGES[params.get('frequency') ?? ''] ?? '' : '';
  return (
    <LeadForm mode={mode} withMessage initialMessage={initialMessage} surface="light" className="mt-3.5" submitLabel={ctaLabel} />
  );
}

export default function LawnContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  // Each contact row's icon sits in a soft green tile. Visual upgrade (2026-11-21): larger tiles and
  // rows, the phone set large; the form, its message box and the hero's prefill are unchanged.
  const tile = 'grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-accent';
  const tileBg = { background: 'color-mix(in srgb, var(--accent) 12%, var(--bg))' };

  return (
    <section id="contact" className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:grid-cols-[1fr_1fr] lg:gap-[72px]">
        <div className="border-t border-rule text-[17px] text-ink sm:text-[18px]">
          <a href={brand.phoneHref} className="flex items-center gap-[18px] border-b border-rule py-[22px] font-heading text-[clamp(28px,3.4vw,44px)] font-extrabold leading-none tracking-[-0.03em] transition-colors hover:text-accent">
            <span className={tile} style={tileBg} aria-hidden="true">
              <Phone size={22} weight="fill" />
            </span>
            <E p="brand.phone">{brand.phone}</E>
          </a>
          {brand.email && (
            <a href={`mailto:${brand.email}`} className="flex min-w-0 items-center gap-[18px] break-all border-b border-rule py-[22px] font-bold text-ink transition-colors hover:text-accent">
              <span className={tile} style={tileBg} aria-hidden="true">
                <Envelope size={18} weight="bold" />
              </span>
              <E p="brand.email">{brand.email}</E>
            </a>
          )}
          {mapsUrl ? (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-[18px] border-b border-rule py-[22px] font-bold text-ink transition-colors hover:text-accent">
              <span className={tile} style={tileBg} aria-hidden="true">
                <MapPin size={18} weight="fill" />
              </span>
              <E p="brand.address">{brand.address}</E>
            </a>
          ) : (
            <div className="flex items-center gap-[18px] border-b border-rule py-[22px] font-bold text-ink">
              <span className={tile} style={tileBg} aria-hidden="true">
                <MapPin size={18} weight="fill" />
              </span>
              <E p="brand.address">{brand.address}</E>
            </div>
          )}
        </div>

        <div className="shadow-brand-2 w-full max-w-[560px] rounded-[22px] border border-rule bg-bg p-6 sm:px-8 sm:pb-8 sm:pt-[30px] lg:justify-self-end">
          <h2 className="font-heading text-[28px] font-extrabold tracking-[-0.02em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <Suspense fallback={<LeadForm mode={mode} withMessage surface="light" className="mt-3.5" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />}>
            <ContactForm mode={mode} prefill={isOwnTrade(content, 'Lawn Care')} ctaLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
