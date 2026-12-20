/**
 * The words of the Studio's Fonts tab and drawer (Xander, 2026-12-20: pick any font for any
 * template, in the build Studio). Labels only, mirroring the Colors drawer's (lib/color-presets-copy.ts).
 * Every line is NEW and waits on his word-for-word sign-off. The pairing names are FONT_PAIRINGS'
 * labels (lib/fonts.ts). Don't put copy in the component.
 *
 * CLIENT-SAFE.
 */
export const FONTS = {
  tab: 'Fonts', // NEW
  heading: 'Fonts', // NEW
  current: 'Current font', // NEW (shown when the site wears a font no pairing matches)
  close: 'Close fonts', // NEW (screen-reader label)
} as const;
