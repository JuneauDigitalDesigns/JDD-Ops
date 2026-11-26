'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashFinalCta — pressure washing closing call to action (Xander approved the mockup 2026-11-18,
// forms in version 11). The wet-asphalt band is the page's ONE dark band, on every page: the lime
// clean line, the eyebrow, headline and sub, and the call button on the left; the white
// lead-capture card on the right. The card's heading is finalCta.cta, the fixed line under it is
// line B as Xander picked it (the line HVAC and car detailing use), and the form is the shared
// <LeadForm>, so it POSTs {name, phone|email} to /api/contact as onboard.js's route expects.
// On a service page (and a town + service page) the form opens with "Service: {service}" in its
// message box. The client's credential badges show under the form; real intake data only.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CheckCircle, ShieldCheck, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

/** Headline with an optional emphasis phrase in lime, legible on the dark band. */
function CtaHeadline({ text, emphasis }: { text: string; emphasis: string | null }) {
  if (!emphasis) return <>{text}</>;
  const i = text.indexOf(emphasis);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-[color:var(--accent-2)]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export const meta = {
  id: 'wash-final-cta',
  category: 'finalCta',
  label: 'Pressure Washing / Final CTA',
  consumes: ['hero.formNote', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'extensions.trustBadges', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function WashFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page (wirePages and the Studio pass it): the form opens with "Service: {service}"
   *  in its message box, the page's only form (Xander 2026-11-10). */
  serviceSlug?: string;
}) {
  const { finalCta, extensions, brand, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  // Lead mode follows the plan, same as the hero/<LeadForm> pattern: starter captures by email,
  // growth/enterprise by phone callback. The provisioned /api/contact route honors the matching
  // LEAD_DELIVERY_MODE, so the posted field (email vs phone) lines up with delivery.
  const mode = leadModeFor(_meta?.selectedPlan);
  const badges = (extensions.trustBadges ?? []).filter((b) => b?.trim());

  return (
    <section id="cta" className="relative isolate overflow-hidden bg-inkPanel py-16 text-onInk lg:py-[104px]">
      <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <div>
          <span className="block h-[5px] w-14 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
          {finalCta.eyebrow && (
            <p className="mt-5 text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-2)]">
              <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3.5 font-heading text-[clamp(32px,4.2vw,52px)] font-bold leading-[1.02] tracking-[-0.022em] text-onInk">
            <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
          </h2>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.65] text-onInkSoft sm:text-[18px]">
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
          {finalCta.frictionReducers.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-x-[22px] gap-y-[10px]">
              {finalCta.frictionReducers.map((f, i) => (
                <span key={f} className="flex items-center gap-2 text-[14.5px] font-semibold text-onInk">
                  <CheckCircle size={18} weight="fill" className="text-[color:var(--accent-2)]" aria-hidden="true" />
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </span>
              ))}
            </div>
          )}
          <a
            href={brand.phoneHref}
            className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[8px] border border-ruleInk px-6 py-[15px] text-[16px] font-semibold text-onInk transition-colors hover:border-[color:var(--accent-2)]"
          >
            <Phone size={18} weight="fill" className="text-[color:var(--accent-2)]" aria-hidden="true" />
            Call <E p="brand.phone">{brand.phone}</E>
          </a>
        </div>

        {/* White capture card: the shared LeadForm owns the POST to /api/contact. */}
        <div className="shadow-brand-3 rounded-[14px] bg-bg p-6 text-ink sm:p-7">
          <h3 className="font-heading text-[22px] font-bold tracking-[-0.016em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h3>
          <p className="mt-1.5 text-[14px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm
            mode={mode}
            surface="light"
            className="mt-3.5"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            {...(service ? { withMessage: true, initialMessage: serviceMessage(service) } : {})}
          />
          {badges.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-3.5 gap-y-1.5 border-t border-rule pt-3.5">
              {badges.map((b, i) => (
                <span key={b} className="flex items-center gap-1.5 text-[12px] font-semibold text-inkSoft">
                  <ShieldCheck size={13} weight="fill" className="text-accent" aria-hidden="true" />
                  <E p={`extensions.trustBadges.${i}`}>{b}</E>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
