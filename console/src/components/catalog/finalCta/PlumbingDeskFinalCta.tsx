'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskFinalCta — Plumbing Front desk (canvas approved 2026-11-28). The page's one soft band,
// centred like the hero: the short accent rule, the eyebrow, the closing headline (its emphasis in
// the readable accent), the line and the client's reducers; then the desk again, a white panel with
// Plumbing Standard's closing form (its heading and button are finalCta.cta; on the website plan the
// plan's own heading); then "Or call" with the number set large.
//
// id="cta" is the target of a service page's "Ask for a quote", and there the form opens with
// "Service: {service}" in its message box, as on PlumbingFinalCta. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-desk-final-cta',
  category: 'finalCta',
  label: 'Plumbing / Front desk closing',
  consumes: ['hero.formNote', 'hero.formLabel', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.headlineEmphasis', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'brand.phone', 'brand.phoneHref', 'services.items'],
  sharedDeps: ['@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

function CtaHeadline({ text, emphasis }: { text: string; emphasis: string | null }) {
  if (!emphasis) return <>{text}</>;
  const i = text.indexOf(emphasis);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-[color:var(--accent-text)]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export default function PlumbingDeskFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page (wirePages and the Studio pass it): the form opens with "Service: {service}". */
  serviceSlug?: string;
}) {
  const { finalCta, brand, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);

  return (
    <section id="cta" className="bg-bgSoft px-5 py-[72px] sm:px-6 lg:py-[112px]">
      <div className="mx-auto grid max-w-[860px] justify-items-center gap-4 text-center">
        <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
        {finalCta.eyebrow && (
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
            <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
          </p>
        )}
        <h2 className="text-balance font-heading text-[34px] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(40px,4.2vw,56px)]"><Fit ch={16}>
          <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
        </Fit></h2>
        {finalCta.sub && (
          <p className="max-w-[50ch] text-[17px] leading-[1.55] text-inkSoft sm:text-[19px]">
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
        )}
        {finalCta.frictionReducers.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-[14px] font-bold text-ink">
            {finalCta.frictionReducers.map((f, i) => (
              <li key={f}><E p={`finalCta.frictionReducers.${i}`}>{f}</E></li>
            ))}
          </ul>
        )}

        <div className="mt-4 w-full max-w-[760px] rounded-[6px] bg-bg p-5 text-left sm:p-10">
          <p className="font-heading text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[24px]">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </p>
          <p className="mt-1.5 text-[15px] leading-[1.5] text-inkSoft">
            <E p="hero.formNote">{formNote(content)}</E>
          </p>
          <LeadForm
            mode={mode}
            surface="light"
            className="mt-4"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            {...(service ? { withMessage: true, initialMessage: serviceMessage(service) } : {})}
          />
        </div>

        {brand.phoneHref && brand.phone && (
          <a
            href={brand.phoneHref}
            className="mt-3 inline-flex items-center gap-3 font-heading text-[23px] font-extrabold tracking-[-0.02em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[28px]"
          >
            <Phone size={24} weight="fill" className="text-accent" aria-hidden="true" />
            <span>Or call <E p="brand.phone">{brand.phone}</E></span>
          </a>
        )}
      </div>
    </section>
  );
}
