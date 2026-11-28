import type { ColorPreset } from '@/data/palette-presets';

/**
 * Roofing Horizon's own palettes (Xander approved the canvas "Roofing Horizon template mockup" on
 * 2026-11-28; Brick is the default). Horizon is a white ground with wide photos: `accent` is the
 * buttons, the eyebrow bars and (as --accent-text) the emphasis words and links; `ink` is the text
 * and the source of the footer's panel; `accent2` is the phone and column heads on that panel, so it
 * is light. Every pair the template draws passes AA (roofing-horizon-template.test.mjs).
 *
 * Kept apart until the template registry takes several templates per industry: they join
 * TEMPLATE_COLOR_PRESETS['roofing-horizon'] then, and are never offered in the sales preview.
 */
export const ROOFING_HORIZON_PRESETS: ColorPreset[] = [
  { id: 'horizon-brick', name: 'Brick', palette: { accent: '#A63A24', accentFg: '#FFFFFF', accent2: '#F2B66D', bg: '#FFFFFF', bgSoft: '#F4F1EE', ink: '#1F1B19', inkSoft: '#5A514C', rule: '#E3DCD6' } },
  { id: 'horizon-storm-blue', name: 'Storm Blue', palette: { accent: '#245A92', accentFg: '#FFFFFF', accent2: '#9CC7F2', bg: '#FFFFFF', bgSoft: '#EEF3F8', ink: '#13202D', inkSoft: '#4B5A69', rule: '#D7E0E9' } },
  { id: 'horizon-slate-copper', name: 'Slate & Copper', palette: { accent: '#9B4E1C', accentFg: '#FFFFFF', accent2: '#E9B57A', bg: '#FFFDFA', bgSoft: '#F4EEE7', ink: '#24211E', inkSoft: '#5C544C', rule: '#E4DCD2' } },
  { id: 'horizon-pine', name: 'Pine', palette: { accent: '#2B6B49', accentFg: '#FFFFFF', accent2: '#E7BE62', bg: '#FFFFFF', bgSoft: '#EEF3EF', ink: '#17211B', inkSoft: '#4B5A51', rule: '#D6E0D9' } },
];
