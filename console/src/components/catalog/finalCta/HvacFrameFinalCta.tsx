'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameFinalCta — the HVAC Full frame closing section (Xander approved the canvas "HVAC Full
// frame template mockup" on 2026-11-28). A photo edge to edge (the third hero photo, else the second,
// else the first; without one, the panel colour), the eyebrow, headline, line and call button on a
// solid block at its lower left, and the form card on the right: where the form rail comes to rest,
// so the page ends on the form (data-frame-rest: lib/FrameRail.tsx steps aside as it gets here). On a
// phone the photo, the block and the card stack. The same form and props as every closing form: the
// plan sets its mode, and on a service page it opens with "Service: {service}". Every colour is a
// palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ShieldCheck } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';
import { FormReassurance } from '@/lib/FormReassurance';

export const meta = {
  id: 'hvac-frame-final-cta',
  category: 'finalCta',
  label: 'HVAC Full frame / Final CTA',
  consumes: ['hero.formNote', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.headlineEmphasis', 'finalCta.sub', 'finalCta.frictionReducers', 'finalCta.cta', 'extensions.trustBadges', 'brand.phone', 'brand.phoneHref', 'images.hero.slides'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/FormReassurance', '@/lib/CoverImage', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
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
      <span className="text-[color:var(--accent-2)]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

/** Where the rail rides on a wide desktop, so the card sits exactly where the rail lands (48px below 1376 wide). */
// The headline block is anchored by its RIGHT edge, 64px from the card (Xander 2026-12-09: "more towards
// the center", as the hero's), so it sits beside the form instead of against the page's left edge.
const REST_RIGHT = 'max(48px, calc((100vw - 1280px) / 2 + 48px))';

export default function HvacFrameFinalCta({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const { finalCta, extensions, brand, images, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);
  const badges = (extensions.trustBadges ?? []).filter((b) => b?.trim());
  const slides = images.hero?.slides ?? [];
  const photo = slides[2] ?? slides[1] ?? slides[0];

  return (
    <section id="cta" className="relative isolate flex flex-col bg-inkPanel text-onInk lg:flow-root lg:min-h-[720px]" style={{ ['--frame-rest-right' as string]: REST_RIGHT }}>
      {photo?.url && (
        <div className="relative h-[300px] overflow-hidden sm:h-[400px] lg:absolute lg:inset-0 lg:h-auto">
          <CoverImage url={photo.url} alt={photo.alt ?? ''} sizes="100vw" />
        </div>
      )}

      <div className="relative z-[2] bg-inkPanel px-5 py-10 sm:px-8 lg:absolute lg:bottom-16 lg:right-[calc(var(--frame-rest-right)+436px)] lg:max-w-[calc(100%-548px)] lg:rounded-[6px] lg:p-11 xl:max-w-[600px]">
        {finalCta.eyebrow && <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--accent-2)]"><E p="finalCta.eyebrow">{finalCta.eyebrow}</E></p>}
        <h2 className="mt-3.5 font-heading text-[clamp(32px,3.4vw,48px)] font-bold leading-[1.04] tracking-[-0.025em] text-onInk">
          <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
        </h2>
        {finalCta.sub?.trim() && <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.6] text-onInkSoft"><E p="finalCta.sub">{finalCta.sub}</E></p>}
        <FormReassurance items={finalCta.frictionReducers} path="finalCta.frictionReducers" tone="onInk" className="mt-6" />
        {brand.phoneHref && (
          <a
            href={brand.phoneHref}
            className="mt-7 inline-flex min-h-[54px] items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[12px] border-[1.5px] border-[color:color-mix(in_srgb,var(--on-ink)_70%,transparent)] px-6 text-[16px] font-semibold text-onInk transition-colors hover:border-onInk"
          >
            <Phone size={18} weight="fill" aria-hidden="true" />
            Call <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>

      {/* The resting place of the form rail: the same form, in the same spot on a wide desktop. It stays in
          the flow, so a taller form (the service page's message box) makes the section taller. */}
      <div
        data-frame-rest=""
        className="shadow-brand-3 relative z-[3] mx-4 mb-10 mt-0 rounded-[18px] bg-bg p-6 text-ink sm:mx-8 lg:my-16 lg:ml-auto lg:w-[372px] lg:[margin-right:var(--frame-rest-right)]"
      >
        <h3 className="font-heading text-[20px] font-bold leading-[1.2] tracking-[-0.01em] text-ink">
          {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
        </h3>
        <p className="mt-1.5 text-[13.5px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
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
    </section>
  );
}
