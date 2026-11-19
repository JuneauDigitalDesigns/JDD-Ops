import type { Config } from 'tailwindcss';
import {
  fontSize as brandFontSize, letterSpacing as brandTracking, spacing as brandSpacing,
  borderRadius as brandRadius, boxShadow as brandShadow, maxWidth as brandMaxWidth,
} from '../template/src/styles/tokens';
import rhythm from '../template/src/styles/rhythm.plugin';

// Token set for the JDD Console. TWO worlds, deliberately:
//   • CLIENT-BRAND tokens (accent/bg/ink/rule/accent050…) bind to CSS vars set per-route
//     by the /build layout from CONTENT.brand — used ONLY by catalog preview components.
//     A client may have a dark palette; that must keep rendering correctly. Never unify
//     these with chrome.
//   • CHROME tokens are the console's own UI. The console is LIGHT-ONLY (warm cream);
//     there is no dark theme. `surface/panel/fg*/rule*` are canonical. The `ui*` keys are
//     retained ALIASES of the same underlying vars (globals.css maps --ui-* → canonical)
//     so /build and /onboard can no longer drift apart. Prefer the canonical names in new
//     code; the ui* spellings are migrated opportunistically.
//
// SIZING LIVES HERE. fontSize and spacing below are the single source of truth — the app
// previously had no scale at all, so sizes were re-typed inline in ~23 files. Change the
// scale here, not in components.
const config: Config = {
  content: [
    './src/**/*.{ts,tsx}',
    // Template-owned code the console RENDERS (Phase 6 imports
    // @template/lib/StickyCallBar into PageStudio). Without this glob its Tailwind classes are
    // never generated in the console build and the preview renders an unstyled bar.
    '../template/src/lib/**/*.{ts,tsx}',
    // The shared lead form (@jdd/ui), which every catalog form renders. Unscanned, a class used only
    // there came out as nothing: the detailing hero's button sat level with the labels (2026-11-19).
    './node_modules/@jdd/ui/src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      // Type scale — one notch down from where it was. The old scale sat ~15-20% ABOVE
      // stock Tailwind; this app is a control panel, and that sizing is why every screen
      // fit so little. [size, lineHeight] pairs.
      //
      // 14px is the FLOOR for body text and it is not negotiable. The density this
      // redesign buys comes from radii, gutters, control heights and chrome — not from
      // shrinking prose. Going to 13px here would trade legibility for a few rows.
      //
      // CLIENT-BRAND sizing, shared with the exported template via ../template/src/styles/tokens.
      // Spread first so the console's own CHROME keys below always win a name collision: the
      // chrome scale has a 14px body floor that must not be overwritten by a client-site scale.
      // The two sets use disjoint key names on purpose (display-1/card-title/lead/body/small/fine
      // vs sm/base/lg/xl/label/kicker/meta), so no collision is expected; the ordering is a guard.
      fontSize: {
        ...brandFontSize,
        '2xs': ['11.5px', { lineHeight: '1.45' }], // smallest legal size; badges only
        xs: ['12.5px', { lineHeight: '1.5' }],     // secondary
        sm: ['14px', { lineHeight: '1.5' }],       // BASE BODY — the workhorse
        base: ['15px', { lineHeight: '1.55' }],
        lg: ['17px', { lineHeight: '1.45' }],
        xl: ['19px', { lineHeight: '1.35' }],      // section headers
        '2xl': ['22px', { lineHeight: '1.25' }],
        '3xl': ['26px', { lineHeight: '1.15' }],   // screen titles
        '4xl': ['32px', { lineHeight: '1.1' }],
        '5xl': ['42px', { lineHeight: '1.05' }],
        // Semantic sizes for chrome — use these instead of arbitrary values.
        label: ['13.5px', { lineHeight: '1.4' }],  // form field labels
        kicker: ['11.5px', { lineHeight: '1.4' }], // SECTION EYEBROWS ONLY
        meta: ['11px', { lineHeight: '1.4' }],     // counts, durations, slugs, timestamps
      },
      // `text-accent` resolves to the ACCESSIBLE accent; every other utility keeps the raw
      // brand color. Tailwind consults `theme.textColor` before `theme.colors`, so this
      // remaps only the text utility — `bg-accent` / `border-accent` still paint the authored
      // hex, which is what the client picked it for.
      //
      // The `var(--accent)` fallback is LOAD-BEARING here in a way it is not in the template:
      // `--accent-text` is only set where paletteVars() is applied (the /build preview
      // subtree), but console chrome uses `text-accent` too (e.g. the icon picker). Without
      // the fallback those chrome elements would resolve an undefined var.
      //
      // Measured 2026-08-18: accent-as-text was one of three color-contrast failures holding
      // Lighthouse Accessibility at 96 on the exported site (#e08b29 on #ffffff = 2.66:1).
      textColor: {
        accent: 'var(--accent-text, var(--accent))',
      },
      colors: {
        // Client-brand tokens — bound to CSS vars set per previewed site. Reserved
        // for catalog components; never used by studio chrome.
        accent: 'var(--accent)',
        accentFg: 'var(--accent-fg)',
        accentInk: 'var(--accent-ink)',
        bg: 'var(--bg)',
        bgSoft: 'var(--bg-soft)',
        ink: 'var(--ink)',
        inkSoft: 'var(--ink-soft)',
        rule: 'var(--rule)',
        // Derived brand tones (runtime, from palette.ts) — richer editorial palette
        // + on-brand dark "contrast" skin. Reserved for catalog preview components.
        accentStrong: 'var(--accent-strong)',
        accent050: 'var(--accent-050)',
        accent100: 'var(--accent-100)',
        accent200: 'var(--accent-200)',
        inkPanel: 'var(--ink-panel)',
        inkPanel2: 'var(--ink-panel-2)',
        onInk: 'var(--on-ink)',
        onInkSoft: 'var(--on-ink-soft)',
        ruleInk: 'var(--rule-ink)',
        // Availability / emergency cues only ("24/7", "same-day"). A fixed alert red,
        // AA-adjusted per client background — see urgentTone() in lib/palette.ts.
        urgent: 'var(--urgent)',
        // Runbook chrome tokens — bound to global :root vars (JDD light/dark palette).
        surface: 'var(--surface)',
        surface2: 'var(--surface-2)',
        panel: 'var(--panel)',
        panel2: 'var(--panel-2)',
        bgDeep: 'var(--bg-deep)',
        fg: 'var(--fg)',
        fg2: 'var(--fg-2)',
        fg3: 'var(--fg-3)',
        ruleStrong: 'var(--rule-strong)',
        ok: 'var(--ok)',
        warn: 'var(--warn)',
        danger: 'var(--danger)',
        // Studio-chrome tokens — themed CSS vars, ui* = chrome only, kept separate
        // from the client-brand vars above so previews stay true.
        uiBg: 'var(--ui-bg)',
        uiBgSoft: 'var(--ui-bg-soft)',
        uiSurface: 'var(--ui-surface)',
        uiSurface2: 'var(--ui-surface-2)',
        uiFg: 'var(--ui-fg)',
        uiFg2: 'var(--ui-fg-2)',
        uiFg3: 'var(--ui-fg-3)',
        uiAccent: 'var(--ui-accent)',
        uiAccentInk: 'var(--ui-accent-ink)',
        uiRule: 'var(--ui-rule)',
        uiRuleStrong: 'var(--ui-rule-strong)',
        uiCanvas: 'var(--ui-canvas)',
        uiInk: 'var(--ui-ink)',
        uiInkSoft: 'var(--ui-ink-soft)',
        uiCardRule: 'var(--ui-card-rule)',
      },
      fontFamily: {
        sans: 'var(--font-sans)',
        heading: 'var(--font-heading)',
        // Studio chrome fonts (JDD): Hanken Grotesk body, Big Shoulders display,
        // DM Mono for kickers/labels.
        chrome: ['var(--font-hanken)', 'system-ui', 'sans-serif'],
        display: ['var(--font-big-shoulders)', 'var(--font-hanken)', 'sans-serif'],
        chromeMono: ['var(--font-dm-mono)', 'ui-monospace', 'monospace'],
        // Runbook chrome fonts.
        body: ['var(--font-hanken)', 'Hanken Grotesk', 'sans-serif'],
        mono: ['var(--font-dm-mono)', 'DM Mono', 'monospace'],
      },
      // Spread first, same collision-guard ordering as fontSize above.
      letterSpacing: {
        ...brandTracking,
        tightest: '-0.04em',
        tightish: '-0.02em',
        wideish: '0.08em',
        widest2: '0.14em',
      },
      // Console chrome had no spacing scale of its own; this is the client-brand gutter/section
      // scale, shared with the template via ../template/src/styles/tokens, so the /build preview
      // resolves the same section bands the export will.
      spacing: { ...brandSpacing },
      // Elevation ladder — layering is what makes the console read as an app rather
      // than a page. Ascending: raised (cards) → panel (drawers) → overlay (catalog
      // picker) → floating (contextual toolbars pinned over the canvas).
      // Spread first, same collision-guard ordering as fontSize above.
      boxShadow: {
        ...brandShadow,
        raised: '0 1px 2px rgba(20,18,12,0.04), 0 4px 12px -4px rgba(20,18,12,0.10)',
        panel: '0 2px 6px rgba(20,18,12,0.05), 0 24px 60px -28px rgba(20,18,12,0.32)',
        overlay: '0 8px 20px rgba(20,18,12,0.10), 0 48px 100px -32px rgba(20,18,12,0.42)',
        floating: '0 2px 8px rgba(20,18,12,0.10), 0 12px 32px -10px rgba(20,18,12,0.28)',
        glow: '0 12px 40px -10px var(--accent-glow)',
      },
      // Spread first, same collision-guard ordering as fontSize above. `panel` COLLIDES on
      // purpose: chrome's `panel: '12px'` must win over tokens.ts's `panel: '14px'` because
      // `rounded-panel` in console chrome has to keep matching `.panel` in globals.css. This is
      // intentional, verified 2026-10-06; do not "fix" it. Catalog preview components that
      // genuinely need the template's 14px should use `rounded-[14px]` directly, or prefer
      // `rounded-control` / `rounded-slab`, which do not collide with chrome.
      borderRadius: {
        ...brandRadius,
        xl2: '22px',
        // Matches .panel in globals.css. Use for surfaces that should read as the
        // same container class as .panel but can't take the class itself.
        panel: '12px',
      },
      // Console chrome had no maxWidth scale of its own; shared with the template the same way
      // spacing is above.
      maxWidth: { ...brandMaxWidth },
      backgroundImage: {
        'accent-grad': 'var(--accent-grad)',
      },
    },
  },
  plugins: [rhythm],
};

export default config;
