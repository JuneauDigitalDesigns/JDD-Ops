'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFinalCta — Northstar "Home — Standard" final CTA, premium pass (2026-11-09, approved mockup).
// The signature navy band (flat ink-panel since the 2026-11-20 visual upgrade: no glow, no forced
// graphics) with the pitch on the left, its reassurances as ruled rows, and a
// white lead-CAPTURE card on the right. The form is the shared <LeadForm>, so it POSTs {name,
// phone|email} to /api/contact exactly as onboard.js's provisioned contact route expects —
// provisioning keeps working on the exported client site. New: extensions.trustBadges render as a
// hairline seal row under the form (real intake data only; hidden when empty). The headline's
// emphasis word is the brand ACCENT (editable). Reads finalCta.* + brand phone.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Check } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

/** Headline with an optional accent emphasis phrase, matching `.cta-grid h2 .em`. */
function CtaHeadline({ text, emphasis }: { text: string; emphasis: string | null }) {
  if (!emphasis) return <>{text}</>;
  const i = text.indexOf(emphasis);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      {/* --accent-on-ink: the accent legible on the dark band. --accent-text is darkened for a
          light ground and measured 2.2:1 here (2026-11-15, colour presets D6). */}
      <span className="text-[color:var(--accent-on-ink,var(--accent))]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export const meta = {
  id: 'hvac-final-cta',
  category: 'finalCta',
  label: 'HVAC / Final CTA',
  consumes: ['hero.formNote', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'extensions.trustBadges'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacFinalCta({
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
  // Lead mode follows the plan, same as the hero/<LeadForm> pattern: starter captures by email,
  // growth/enterprise by phone callback. The provisioned /api/contact route honors the matching
  // LEAD_DELIVERY_MODE, so the posted field (email vs phone) lines up with delivery.
  const mode = leadModeFor(_meta?.selectedPlan);
  const badges = (extensions.trustBadges ?? []).filter((b) => b?.trim());

  return (
    <section id="cta" className="relative isolate overflow-hidden bg-inkPanel py-16 text-onInk lg:py-[104px]">
      <div className="mx-auto grid max-w-[1120px] items-center gap-11 px-5 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          {finalCta.eyebrow && (
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-onInkSoft">
              <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
              <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-[18px] font-heading text-[clamp(36px,4.6vw,62px)] font-semibold leading-[1.02] text-onInk [text-wrap:balance]">
            <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
          </h2>
          <p className="mt-5 max-w-[46ch] text-[17.5px] leading-[1.65] text-onInkSoft">
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
          {finalCta.frictionReducers.length > 0 && (
            <ul className="mt-[30px] max-w-[460px] border-t border-ruleInk">
              {finalCta.frictionReducers.map((f, i) => (
                <li key={f} className="flex items-center gap-2.5 border-b border-ruleInk py-[13px] text-[14.5px] font-semibold text-onInk">
                  <Check size={16} weight="bold" className="shrink-0 text-[color:var(--accent-on-ink,var(--accent))]" aria-hidden="true" />
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* White capture card — the shared LeadForm owns the POST to /api/contact. */}
        <div className="shadow-brand-3 overflow-hidden rounded-[14px] bg-bg text-ink">
          <span className="accent-bar block !h-[5px] !w-auto !rounded-none" aria-hidden="true" />
          <div className="p-6 sm:p-7">
          <h3 className="font-heading text-[23px] font-semibold text-ink lg:text-[25px]">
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
            <ul className="mt-[18px] flex flex-wrap gap-x-[18px] gap-y-2 border-t border-rule pt-4">
              {badges.map((b, i) => (
                <li key={b} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-inkSoft">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--accent-2)]" aria-hidden="true" />
                  <E p={`extensions.trustBadges.${i}`}>{b}</E>
                </li>
              ))}
            </ul>
          )}
          </div>
        </div>
      </div>
    </section>
  );
}
