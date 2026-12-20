'use client';
// ─────────────────────────────────────────────────────────────────────────────
// AboutFeature — recomposed as an image-forward split (see DESIGN-LANGUAGE.md).
// A large feature image beside the mission statement + count-up stats. Image-led;
// distinct from the story split / stat stack / pillar index.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { responsiveImage } from '@/lib/img';
import { useCountUp } from '@/lib/useCountUp';
import { skinClasses, type SkinId } from '@/lib/skins';
import { EASE, viewportOnce, stillFor } from '@/lib/motion';

export const meta = {
  id: 'about-feature',
  category: 'about',
  label: 'About / Mission-led',
  consumes: ['about.eyebrow', 'about.title', 'about.body', 'about.stats', 'images.about.feature', 'brand.short', 'brand.name', 'images.crew.photo'],
  sharedDeps: ['framer-motion', '@/lib/useCountUp', '@/lib/skins', '@/lib/motion'],
  skins: ['default', 'soft', 'inverted'],
  /** Structural archetype, from src/lib/archetypes.ts. Unique within the category. */
  archetype: 'count-up-centerpiece',
  /** True if this component owns a SIGNATURE motion moment (a scroll-linked transform, a pin,
   *  a count-up). Decision 26 budgets these per PAGE, not per section: at most two on a page,
   *  enforced by console/test/page-rhythm.test.mjs. Micro-reveals are free and do not count. */
  signature: true,
} as const;

function StatItem({
  n, l, np, lp, run, reduce, idx, s,
}: { n: string; l: string; np: string; lp: string; run: boolean; reduce: boolean; idx: number; s: ReturnType<typeof skinClasses> }) {
  const v = useCountUp(n, run, reduce, idx * 80);
  return (
    <div>
      <p className="font-heading text-4xl font-black text-accent"><E p={np} fit>{v}</E></p>
      <p className={`mt-1 text-sm ${s.body}`}><E p={lp}>{l}</E></p>
    </div>
  );
}

export default function AboutFeature({
  content = CONTENT,
  skin = 'default',
}: {
  content?: SiteContent;
  skin?: SkinId;
}) {
  const reduce = useReducedMotion() ?? false;
  const still = stillFor(skin, reduce);
  const s = skinClasses(skin);
  const { about, images, brand } = content;
  const statsRef = useRef<HTMLDivElement>(null);
  const [statsIn, setStatsIn] = useState(false);
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const img = images.about.feature || images.crew?.photo;

  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setStatsIn(true); io.disconnect(); } },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="about" className={`px-6 py-24 ${s.section}`}>
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
        {/* Feature image — the dominant element */}
        <motion.div
          className="relative overflow-hidden rounded-[28px]"
          style={{ aspectRatio: '4/3' }}
          initial={still ? false : { opacity: 0, x: -16 }}
          whileInView={still ? undefined : { opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {img ? (
            <img {...responsiveImage(img)} alt={`${brand.name} team`} loading="lazy" decoding="async"
              /* Out of flow (absolute), so this is not a CLS fix — it is a bytes fix: the
                 origin was serving one fixed width to every device. */
              width={1200} height={900} sizes="(min-width: 1024px) 560px, 100vw"
              className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            /* Flat accent panel (decision 30b). The dot grid below is hard-stopped, so it is a
               halftone rather than a feather, and stays. */
            <div className="absolute inset-0 bg-accent">
              <div
                className="absolute inset-0 opacity-[0.12]"
                style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '22px 22px' }}
              />
              {/* `text-accentFg`, never a hard-coded white: the on-accent foreground is DERIVED
                  by measured contrast, and hard-coding white discards that guarantee on exactly
                  the palettes where it matters. The giant initial is decoration, so it keeps its
                  opacity and is aria-hidden; the label is real text, so per SPEC §10a it takes no
                  opacity and gets its hierarchy from size and tracking instead. */}
              <span aria-hidden className="absolute -right-4 top-1/2 -translate-y-1/2 font-heading text-[9rem] font-black leading-none text-accentFg/15">
                {brand.short?.[0] ?? brand.name?.[0] ?? '★'}
              </span>
              <span className="absolute left-8 top-1/2 -translate-y-1/2 text-fine uppercase tracking-wide text-accentFg">
                {brand.short || brand.name}
              </span>
            </div>
          )}
        </motion.div>

        {/* Mission + count-up stats */}
        <motion.div
          initial={still ? false : { opacity: 0, x: 16 }}
          whileInView={still ? undefined : { opacity: 1, x: 0 }}
          viewport={viewportOnce}
          transition={{ duration: 0.55, ease: EASE, delay: 0.08 }}
        >
          <h2 className={`mt-4 font-heading text-3xl font-bold leading-[1.02] tracking-[-0.02em] ${s.heading} md:text-4xl`}>
            <E p="about.title">{about.title}</E>
          </h2>
          <p className={`mt-5 text-lg leading-relaxed ${s.body}`}><E p="about.body">{about.body}</E></p>

          {about.stats.length > 0 && (
            <div ref={statsRef} className={`mt-10 grid grid-cols-2 gap-6 border-t ${s.rule} pt-8`}>
              {about.stats.map((st, i) => (
                <StatItem key={st.l} n={st.n} l={st.l} np={`about.stats.${i}.n`} lp={`about.stats.${i}.l`} run={statsIn && !still} reduce={reduce} idx={i} s={s} />
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
