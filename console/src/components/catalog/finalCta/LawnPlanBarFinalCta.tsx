'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarFinalCta — Lawn Plan bar (canvas approved 2026-11-28). The page's one solid band of the
// palette, full width and square: the pitch on the left (eyebrow, headline, sub, the client's offer
// when they have one, the friction reducers, the phone) and the lead form on the right in a square
// white panel. The form sits on white because the shared form's button is the accent colour, which
// the band itself is. The form's heading and button are Lawn's own (finalCta.cta), as LawnFinalCta.
//
// id="cta": a service page's "Ask for a quote" jumps here, and on a service page (wirePages and the
// Studio pass serviceSlug) the form opens with "Service: {service}" in its message box, the page's
// only form (Xander 2026-11-10). Every colour is a palette token; no graphic.
// ─────────────────────────────────────────────────────────────────────────────
import { CheckCircle, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

export const meta = {
  id: 'lawn-planbar-final-cta',
  category: 'finalCta',
  label: 'Lawn / Plan bar closing band',
  consumes: ['hero.formNote', 'hero.formLabel', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.headlineEmphasis', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'extensions.offerBadge', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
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
      <span className="underline decoration-[3px] underline-offset-[6px]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export default function LawnPlanBarFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page (wirePages and the Studio pass it): the form opens with "Service: {service}". */
  serviceSlug?: string;
}) {
  const { finalCta, extensions, brand, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);
  const offerBadge = extensions.offerBadge?.trim();

  return (
    <section id="cta" className="bg-accent py-16 text-accentFg lg:py-[112px]">
      <div className="mx-auto grid max-w-[1280px] items-start gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-20 lg:px-12">
        <div className="min-w-0">
          {finalCta.eyebrow && (
            <p className="text-[13px] font-bold uppercase tracking-[0.14em]">
              <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-5 text-balance font-heading text-[clamp(40px,5.2vw,78px)] font-extrabold leading-[0.97] tracking-[-0.03em]">
            <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
          </h2>
          <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.6] sm:text-[19px]">
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
          {offerBadge && (
            <p className="mt-6">
              <span className="inline-flex bg-bg px-3.5 py-2 text-[14px] font-bold text-ink">
                <E p="extensions.offerBadge">{offerBadge}</E>
              </span>
            </p>
          )}
          {finalCta.frictionReducers.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2.5">
              {finalCta.frictionReducers.map((f, i) => (
                <li key={f} className="flex items-center gap-2 border border-[color:var(--accent-fg)] px-3.5 py-2 text-[14px] font-bold">
                  <CheckCircle size={18} weight="fill" className="shrink-0" aria-hidden="true" />
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </li>
              ))}
            </ul>
          )}
          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="mt-8 inline-flex items-center gap-2.5 font-heading text-[24px] font-extrabold tracking-[-0.015em] underline decoration-2 underline-offset-[6px] sm:text-[28px]"
            >
              <Phone size={22} weight="fill" aria-hidden="true" />
              Call <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>

        <div className="min-w-0 bg-bg p-5 text-ink sm:p-9 [&_button]:rounded-none [&_input]:rounded-none [&_textarea]:rounded-none">
          <h3 className="font-heading text-[24px] font-extrabold tracking-[-0.02em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h3>
          <p className="mt-1.5 text-[15px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm
            mode={mode}
            surface="light"
            className="mt-4"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            {...(service ? { withMessage: true, initialMessage: serviceMessage(service) } : {})}
          />
        </div>
      </div>
    </section>
  );
}
