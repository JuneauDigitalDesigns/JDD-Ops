'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingFinalCta — the signature ACCENT-BLUE band (not navy — that's the hero and the footer),
// premium pass (2026-11-09, approved mockup). Same two-column shape as HvacFinalCta (pitch left,
// white LeadForm card right; stacked on a phone): eyebrow on its accent-bar, the headline with its
// emphasis in the editable accent2 light blue, the sub, the ✓ reducers, then the capture card.
//
// Visual upgrade (Xander, 2026-11-21, his answer Q3): the band is flat Plumbing blue, the client's
// own --accent, with no glow and no gradient wash (RULE-templates-no-forced-graphics.md). The
// reassurances are pills.
//
// Colours: every one is a palette token. Text sits on the accent, so it is built from --accent-fg
// (palette.ts keeps it readable on any accent a client picks): the headline is accent-fg, the body
// and eyebrow a touch of accent into it, the emphasis and checks a little accent2 into it. On the
// Plumbing blue each measures 4.5:1 or better.
// Fixed design, no skin.
//
// Own-proof restyle (Xander approved the canvas "Split panel template mockup: built on the business's own
// proof", 2026-12-20): no section label, the headline in one colour, the reassurances as plain
// 12px tiles with no check icons, and no shadow under the form card. The accent band, the form and a
// service page's message are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

/** On the accent band: the body text. */
const SOFT = 'text-[color:color-mix(in_srgb,var(--accent-fg)_88%,var(--accent))]';

/** The headline, in one colour (own-proof restyle, 2026-12-20). */
function CtaHeadline({ text }: { text: string }) {
  return <>{text}</>;
}

export const meta = {
  id: 'plumbing-final-cta',
  category: 'finalCta',
  label: 'Plumbing / Accent-band final CTA',
  consumes: ['hero.formNote', 'finalCta.headline', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers'],
  sharedDeps: ['@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page (wirePages and the Studio pass it): the form opens with "Service: {service}"
   *  in its message box, the page's only form (Xander 2026-11-10). */
  serviceSlug?: string;
}) {
  const { finalCta, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);

  return (
    // id="cta": the target of the service page's "Ask for a quote" (PlumbingServiceDetail), as on HvacFinalCta.
    <section
      id="cta"
      className="bg-accent py-16 text-accentFg lg:py-[112px]"
    >
      <div className="mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <h2 className="text-balance font-heading text-[clamp(38px,5vw,66px)] font-extrabold leading-[1.0] tracking-[-0.022em] text-accentFg">
            <CtaHeadline text={finalCta.headline} />
          </h2>
          <p className={`mt-5 max-w-[46ch] text-[17px] leading-[1.65] sm:text-[18px] ${SOFT}`}>
            <E p="finalCta.sub">{finalCta.sub}</E>
          </p>
          {finalCta.frictionReducers.length > 0 && (
            <div className="mt-7 flex flex-wrap gap-2.5">
              {finalCta.frictionReducers.map((f, i) => (
                <span
                  key={f}
                  className="rounded-[12px] px-[15px] py-[9px] text-[14px] font-bold text-accentFg"
                  style={{ background: 'color-mix(in srgb, var(--accent-fg) 12%, transparent)' }}
                >
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </span>
              ))}
            </div>
          )}
        </div>

        <div
          className="rounded-[12px] bg-bg p-6 text-ink sm:p-7"
        >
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
