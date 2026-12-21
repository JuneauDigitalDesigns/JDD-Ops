'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnFinalCta — "seasonal / organic / airy" final CTA, premium pass (2026-11-09, approved
// mockup). The forest band (ink-panel-2 → ink-panel, a faint sun glow top-right) with the pitch
// on the left — sun eyebrow with a short accent-bar, display heading whose emphasis is sun, lede,
// ✓ reducers — and a white form card on the right carrying the OFFER RIBBON: client-supplied
// (extensions.offerBadge, D10), never invented. A promotional promise to the client's own
// customers, collected at onboarding from a short per-vertical pick list plus free text; absent
// -> the ribbon is simply not rendered (D5), never a default.
// mode stays plan-derived (D11): starter captures email, growth/enterprise captures phone so
// the Retell callback keeps working.
//
// Every colour is a palette token: forest = ink-panel(-2), light text = on-ink / on-ink-soft, the
// sun gold (eyebrow, emphasis, ✓ icons, ribbon) = the editable accent2 slot, with the ribbon's
// label on --accent-2-fg so it stays readable whatever accent2 a client picks. Literal rgba()
// values left are shadow alphas only. Fixed design, no skin.
//
// On a service page (Xander 2026-11-10) wirePages passes `serviceSlug`: the form opens with
// "Service: {service}" in its message box. The band is id="cta" so the service page's "Ask for a
// quote" button lands on it.
//
// Own-proof restyle (Xander approved the canvas "Garden template mockup: built on the business's own
// proof", 2026-12-20): no section label, the headline in one colour, the reassurances as
// plain pills with no check icons, no shadows, and the offer ribbon in sentence case. The form, the
// client's own offer ribbon and a service page's message are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

export const meta = {
  id: 'lawn-final-cta',
  category: 'finalCta',
  label: 'Lawn / Offer-ribbon final CTA',
  consumes: ['hero.formNote', 'finalCta.headline', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'extensions.offerBadge'],
  sharedDeps: ['@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The headline, in one colour (own-proof restyle, 2026-12-20). */
function CtaHeadline({ text }: { text: string }) {
  return <>{text}</>;
}

export default function LawnFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page (wirePages and the Studio pass it): the form opens with "Service: {service}"
   *  in its message box, the page's only form (Xander 2026-11-10). */
  serviceSlug?: string;
}) {
  const { finalCta, extensions, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);
  const offerBadge = extensions.offerBadge?.trim();

  return (
    <section
      id="cta"
      // Visual upgrade (Xander, 2026-11-21): flat forest, no sun glow and no forest-to-forest wash.
      className="bg-inkPanel2 py-16 text-onInk lg:py-[112px]"
    >
      <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <h2 className="text-balance font-heading text-[clamp(38px,5vw,66px)] font-extrabold leading-[1.0] tracking-[-0.025em] text-onInk">
            <CtaHeadline text={finalCta.headline} />
          </h2>
          <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.65] text-onInkSoft sm:text-[18px]">
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
          {finalCta.frictionReducers.length > 0 && (
            <div className="mt-7 flex flex-wrap gap-2.5">
              {finalCta.frictionReducers.map((f, i) => (
                <span
                  key={f}
                  className="rounded-full px-[15px] py-[9px] text-[14px] font-bold text-onInk"
                  style={{ background: 'color-mix(in srgb, var(--on-ink) 8%, transparent)' }}
                >
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="relative rounded-[22px] bg-bg p-6 text-ink sm:p-7">
          {offerBadge && (
            <span
              className="absolute -top-[14px] right-[22px] max-w-[calc(100%-44px)] rounded-full bg-[color:var(--accent-2)] px-[15px] py-[7px] text-[12.5px] font-extrabold leading-[1.15] text-[color:var(--accent-2-fg)]"
            >
              <E p="extensions.offerBadge">{offerBadge}</E>
            </span>
          )}
          <h3 className="font-heading text-[24px] font-extrabold tracking-[-0.02em] text-ink">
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
        </div>
      </div>
    </section>
  );
}
