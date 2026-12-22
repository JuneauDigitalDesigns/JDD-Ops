'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnStats — "seasonal / organic / airy" stat slot, premium pass (2026-11-09, approved mockup).
// DUAL (D14, 2026-10-28 resolution): the four white stat tiles became one HAIRLINE LEDGER on the
// soft band — each stat's positional icon in a soft green tile BESIDE the numeral, cells split by
// vertical rules — and beneath it the season rail as a TIMELINE: "Your year with us", a rule with
// a dot per season. Phone: a 2×2 ledger with the icon above the numeral, and a two-column rail
// without the connecting rule.
//
// Both halves are client-supplied and degrade INDEPENDENTLY (D5):
//   about.stats empty    -> the stat ledger is not rendered (D4 — a statistic is never generated)
//   about.seasons absent -> the rail is not rendered (we do not describe a programme the
//                           client doesn't actually run)
// Every colour is a palette token (the icon tile is accent mixed into bg). Fixed design, no skin.
//
// Own-proof restyle (Xander approved the canvas "Garden template mockup: built on the business's own
// proof", 2026-12-20): the numerals are ink, not the accent, and "Your year with us" is
// sentence case with no accent bar. Both halves still hide without the client's own figures.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'lawn-stats',
  category: 'stats',
  label: 'Lawn / Stat band + season rail',
  consumes: ['about.stats', 'about.seasons'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

// Visual upgrade (Xander, 2026-11-21, Q2): the four positional stat icons are gone. They were the
// same truck, clock, star and pin whatever the figure beside them said ("Eco" got a clock), so the
// figures carry the ledger alone, each on one line.

export default function LawnStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).filter((s) => s.n?.trim());
  const seasons = (content.about.seasons ?? []).filter((s) => s.body?.trim());
  if (!stats.length && !seasons.length) return null;

  return (
    <section className="bg-bgSoft py-12 lg:py-16">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        {stats.length > 0 && (
          <div className="grid grid-cols-2 border-y border-rule lg:grid-cols-4">
            {stats.map((s, i) => (
              <div
                key={s.l || i}
                className={`min-w-0 px-4 py-[18px] lg:px-7 lg:py-[26px] ${
                  i % 2 === 0 ? 'pl-0' : 'border-l border-rule'
                } ${i >= 2 ? 'border-t border-rule' : ''} lg:border-t-0 ${i > 0 ? 'lg:border-l lg:border-rule lg:pl-7' : 'lg:pl-0'}`}
              >
                <div className="whitespace-nowrap font-heading text-[32px] font-extrabold leading-none tracking-[-0.03em] text-ink sm:text-[clamp(34px,3.4vw,46px)]">
                  <E p={`about.stats.${i}.n`}>{s.n}</E>
                </div>
                <div className="mt-2.5 text-[14px] font-semibold leading-[1.35] text-inkSoft sm:text-[14.5px]">
                  <E p={`about.stats.${i}.l`}>{s.l}</E>
                </div>
              </div>
            ))}
          </div>
        )}

        {seasons.length > 0 && (
          <div className={stats.length ? 'mt-[34px] border-t border-rule pt-7' : ''}>
            <div className="text-[15px] font-bold text-ink">Your year with us</div>
            <div className="relative mt-[18px] grid grid-cols-2 gap-5 md:grid-cols-4">
              {/* The timeline's rule: one hairline the season dots sit on (desktop only). */}
              <span className="absolute left-0 right-0 top-1 hidden h-px bg-rule md:block" aria-hidden="true" />
              {seasons.map((s, i) => (
                <div key={s.key} className="relative min-w-0 pt-[22px]">
                  <span
                    className="absolute left-0 top-0 h-[9px] w-[9px] rounded-full bg-accent outline outline-[4px] outline-[color:var(--bg-soft)]"
                    aria-hidden="true"
                  />
                  <div className="text-[14px] font-bold leading-none text-ink">
                    <E p={`about.seasons.${i}.label`}>{s.label}</E>
                  </div>
                  <div className="mt-1.5 first-letter:uppercase text-[14px] leading-[1.5] text-inkSoft">
                    <E p={`about.seasons.${i}.body`}>{s.body}</E>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
