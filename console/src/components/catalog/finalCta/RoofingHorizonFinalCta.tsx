'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonFinalCta — Roofing Horizon (canvas approved 2026-11-28). The hero again, in small:
// the words on white (eyebrow, headline with the emphasis in the readable accent, the sub and the
// call button), then a wide photo with nothing on it (the second hero photo, else the first), then
// the lead form docked on its edge as one row with no heading of its own (the headline above is its
// heading). The one closing call to action on every page but Contact.
//
// id="cta": the service page's "Ask for a quote" button and the vertical's "#cta" links scroll here.
// On a service page (wirePages and the Studio pass serviceSlug) the form opens with
// "Service: {service}" in its message box, as RoofingFinalCta's does.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { CoverImage } from '@/lib/CoverImage';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-horizon-final-cta',
  category: 'finalCta',
  label: 'Roofing / Horizon closing',
  consumes: ['finalCta.eyebrow', 'finalCta.headline', 'finalCta.headlineEmphasis', 'finalCta.sub', 'finalCta.frictionReducers', 'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'services.items', 'finalCta.cta'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/serviceLinks', '@/lib/townLinks'],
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

export default function RoofingHorizonFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  serviceSlug?: string;
}) {
  const { finalCta, images, brand, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);
  // Roofing's own form words for a roofing client; the client's own for anyone else.
  const own = isOwnTrade(content, 'Roofing');
  const slides = images.hero?.slides ?? [];
  const photo = slides[1]?.url ? slides[1] : slides[0]?.url ? slides[0] : images.hero?.portrait ? { url: images.hero.portrait, alt: '' } : null;

  return (
    <section id="cta" className="bg-bg py-16 lg:py-[120px]">
      <div className="mx-auto grid max-w-[1280px] gap-7 px-5 pb-10 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16 lg:px-12 lg:pb-14">
        <div className="min-w-0">
          {finalCta.eyebrow && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-5 text-balance font-heading text-[clamp(42px,5.6vw,84px)] font-extrabold leading-[0.94] tracking-[-0.02em] text-ink"><Fit ch={16}>
            <CtaHeadline text={finalCta.headline} emphasis={finalCta.headlineEmphasis} />
          </Fit></h2>
        </div>
        <div className="min-w-0 lg:pb-1.5">
          {finalCta.sub && (
            <p className="max-w-[46ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="finalCta.sub">{finalCta.sub}</E>
            </p>
          )}
          {brand.phoneHref && (
            <a
              href={brand.phoneHref}
              className="mt-6 inline-flex items-center justify-center gap-2.5 rounded-[6px] border-2 border-ink px-[24px] py-[13px] text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-sm:w-full"
            >
              <Phone size={18} weight="fill" aria-hidden="true" />
              Call <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
      </div>

      {photo && (
        <div className="relative isolate h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:h-[500px]">
          <CoverImage url={photo.url} alt={photo.alt || ''} sizes="100vw" position="object-[center_45%]" />
        </div>
      )}

      <div className="mx-auto max-w-[1280px] px-3 sm:px-8 lg:px-12">
        <div className={`shadow-brand-3 relative z-[2] rounded-[10px] bg-bg p-5 sm:p-7 lg:px-8 ${photo ? '-mt-12 sm:-mt-16 lg:-mt-24' : 'border border-rule'}`}>
          <LeadForm
            mode={mode}
            surface="light"
            layout="row"
            submitLabel={own ? 'Book my inspection' : <E p="finalCta.cta">{content.finalCta.cta}</E>}
            {...(service ? { withMessage: true, initialMessage: serviceMessage(service) } : {})}
          />
        </div>
        {finalCta.frictionReducers.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 px-2 text-[13px] font-bold uppercase tracking-[0.12em] text-inkSoft">
            {finalCta.frictionReducers.map((f, i) => (
              <li key={f}><E p={`finalCta.frictionReducers.${i}`}>{f}</E></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
