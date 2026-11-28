'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameStats — the HVAC Full frame proof line (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28): the client's own numbers (about.stats) on one line under the hero,
// each figure with its label. A stat appears only for an answer the client gave; no answers, no line.
// It stays in the left of the page on a wide desktop, clear of the form rail. Every colour is a
// palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'hvac-frame-stats',
  category: 'stats',
  label: 'HVAC Full frame / Numbers',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacFrameStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="border-b border-rule bg-bg">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <ul className="flex flex-wrap gap-x-10 gap-y-4 py-7 xl:pr-[420px]">
          {stats.map(({ s, i }) => (
            <li key={s.l || i} className="flex items-baseline gap-2">
              <b className="font-heading text-[26px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums">
                <E p={`about.stats.${i}.n`}>{s.n}</E>
              </b>
              {s.l?.trim() && (
                <span className="text-[15px] text-inkSoft"><E p={`about.stats.${i}.l`}>{s.l}</E></span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
