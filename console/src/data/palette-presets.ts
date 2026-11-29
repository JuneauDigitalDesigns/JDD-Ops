/**
 * Colour presets for the trade templates (Xander, approved 2026-11-15; mockups at
 * claude.ai/artifact/MpvbkdK7fwxE5MmCfwScpN, decisions D1–D3).
 *
 * A preset is a designed pairing of accent and backgrounds, chosen as ONE unit — the Colors drawer in
 * the sales preview and the Studio never offers the slots separately. Each preset names all eight
 * `brand.palette` slots, because these templates paint structure from them: `ink` becomes the dark
 * hero/CTA/footer bands (--ink-panel, and --ink-panel-2 mixes in the accent for every CTA gradient),
 * and `accent2` is navy structure on HVAC but the emphasis colour on the dark bands for roofing,
 * plumbing and lawn care. A palette that leaves accent2 out turns the HVAC hero and eyebrows grey
 * (measured on the e2e fixture's own palette: 13 texts below AA against 5), which is why there is no
 * free-form "brand colours" option (D3). D3 was relaxed on 2026-11-28 for one route only: the Studio's
 * "From a logo" tab (lib/palette-gen) may put a palette that isn't a preset on a site, because it always
 * writes all eight slots and checks them against what the template draws before anything is shown.
 *
 * The FIRST preset of each trade is the template default: the approved template palette, and the one
 * presetFor() renders (VERTICAL_LANGUAGES reads it from here, so there is one authority). HVAC's
 * Northstar orange moved from #E0602C to #C84B1A on 2026-11-15 (D6): #E0602C failed AA with either
 * label colour (white 3.7, navy 4.15); #C84B1A passes with white at 4.7.
 *
 * No schema field records the choice (D2): the preset a site uses is found by matching its eight
 * slots (matchColorPreset). No match is "Current colors".
 *
 * Every preset was contrast-checked on the rendered template (all text, real backgrounds) and adds no
 * failure its trade's default doesn't have; color-presets.test.mjs holds the token-level pairs.
 * CLIENT-SAFE: imported by 'use client' components.
 */
import type { VerticalId } from '@/lib/verticals';

export const PALETTE_SLOTS = ['accent', 'accentFg', 'accent2', 'bg', 'bgSoft', 'ink', 'inkSoft', 'rule'] as const;
export type PaletteSlot = (typeof PALETTE_SLOTS)[number];
export type PresetPalette = Record<PaletteSlot, string>;

export type ColorPreset = {
  /** Unique across every trade: a lead stores only this id. */
  id: string;
  /** Operator-facing name, approved word for word (strings S9–S28). */
  name: string;
  palette: PresetPalette;
};

export const COLOR_PRESETS: Partial<Record<VerticalId, ColorPreset[]>> = {
  hvac: [
    { id: 'northstar', name: 'Northstar', palette: { accent: '#C84B1A', accentFg: '#FFFFFF', accent2: '#1E3A5F', bg: '#FFFFFF', bgSoft: '#F4F6F8', ink: '#13293F', inkSoft: '#4C5E74', rule: '#E2E8F0' } },
    { id: 'glacier', name: 'Glacier', palette: { accent: '#0E7490', accentFg: '#FFFFFF', accent2: '#12355B', bg: '#FFFFFF', bgSoft: '#EEF5F8', ink: '#0C2233', inkSoft: '#486070', rule: '#D9E6EC' } },
    { id: 'ember', name: 'Ember', palette: { accent: '#C2410C', accentFg: '#FFFFFF', accent2: '#4A3326', bg: '#FFFDFA', bgSoft: '#F7F0EA', ink: '#24190F', inkSoft: '#5E4F44', rule: '#EADFD5' } },
    { id: 'evergreen', name: 'Evergreen', palette: { accent: '#15803D', accentFg: '#FFFFFF', accent2: '#1F3B2E', bg: '#FFFFFF', bgSoft: '#F0F5F1', ink: '#11231A', inkSoft: '#4A5E52', rule: '#DAE5DD' } },
  ],
  roofing: [
    { id: 'clay-amber', name: 'Clay & Amber', palette: { accent: '#B4512A', accentFg: '#FFFFFF', accent2: '#E8A33D', bg: '#FFFFFF', bgSoft: '#F5F2EF', ink: '#231D1A', inkSoft: '#5B4F48', rule: '#E2D9D2' } },
    { id: 'slate', name: 'Slate', palette: { accent: '#3F5A73', accentFg: '#FFFFFF', accent2: '#F0B45A', bg: '#FFFFFF', bgSoft: '#F2F4F6', ink: '#1A2129', inkSoft: '#505C68', rule: '#DDE2E7' } },
    { id: 'copper', name: 'Copper', palette: { accent: '#9A4A1E', accentFg: '#FFFFFF', accent2: '#E9C46A', bg: '#FFFCF8', bgSoft: '#F6EFE6', ink: '#2A1E17', inkSoft: '#62523F', rule: '#E6D9CA' } },
    { id: 'cedar', name: 'Cedar', palette: { accent: '#2F6F4E', accentFg: '#FFFFFF', accent2: '#E3B55B', bg: '#FFFFFF', bgSoft: '#F1F4F1', ink: '#1A211C', inkSoft: '#4E5A52', rule: '#DCE3DD' } },
  ],
  plumbing: [
    { id: 'harbor', name: 'Harbor', palette: { accent: '#1E6FA8', accentFg: '#FFFFFF', accent2: '#6FC4F5', bg: '#FFFFFF', bgSoft: '#EEF4F8', ink: '#10212E', inkSoft: '#4C6274', rule: '#D7E3EC' } },
    { id: 'navy-gold', name: 'Navy & Gold', palette: { accent: '#1E3A8A', accentFg: '#FFFFFF', accent2: '#FBBF24', bg: '#FFFFFF', bgSoft: '#F1F4FA', ink: '#0F172A', inkSoft: '#4B5568', rule: '#DCE3EE' } },
    { id: 'aqua', name: 'Aqua', palette: { accent: '#0F766E', accentFg: '#FFFFFF', accent2: '#5EEAD4', bg: '#FFFFFF', bgSoft: '#ECF6F4', ink: '#0B2422', inkSoft: '#47605C', rule: '#D3E6E2' } },
    { id: 'copper-pipe', name: 'Copper Pipe', palette: { accent: '#A8481F', accentFg: '#FFFFFF', accent2: '#F4B183', bg: '#FFFFFF', bgSoft: '#F7F2ED', ink: '#14202B', inkSoft: '#52606B', rule: '#E6DDD4' } },
  ],
  'lawn-care': [
    { id: 'meadow', name: 'Meadow', palette: { accent: '#2F7A33', accentFg: '#FFFFFF', accent2: '#E8B33A', bg: '#FCFCF8', bgSoft: '#EFF3E9', ink: '#16251A', inkSoft: '#4C5F50', rule: '#D8E2D0' } },
    { id: 'sage', name: 'Sage', palette: { accent: '#4A7656', accentFg: '#FFFFFF', accent2: '#E9C46A', bg: '#FBFAF6', bgSoft: '#EEF0E8', ink: '#1F2A22', inkSoft: '#56625A', rule: '#DADFD2' } },
    { id: 'harvest', name: 'Harvest', palette: { accent: '#A3501C', accentFg: '#FFFFFF', accent2: '#F2C14E', bg: '#FCFAF5', bgSoft: '#F4EEE2', ink: '#2A2117', inkSoft: '#625544', rule: '#E4DACA' } },
    { id: 'pine-sky', name: 'Pine & Sky', palette: { accent: '#1F6B4F', accentFg: '#FFFFFF', accent2: '#9BD3F0', bg: '#FBFCFB', bgSoft: '#EBF3F1', ink: '#12232A', inkSoft: '#4A5E60', rule: '#D5E3DF' } },
  ],
  'car-detailing': [
    { id: 'champagne', name: 'Champagne', palette: { accent: '#C9A14B', accentFg: '#0D0E12', accent2: '#3E5C82', bg: '#0D0E12', bgSoft: '#14161C', ink: '#F2F4F8', inkSoft: '#A3ADBC', rule: '#262A33' } },
    { id: 'ice', name: 'Ice', palette: { accent: '#6CA3D0', accentFg: '#0B0F14', accent2: '#3E5C82', bg: '#0B0F14', bgSoft: '#121820', ink: '#EEF3F8', inkSoft: '#A0ACBA', rule: '#24303C' } },
    { id: 'bronze', name: 'Bronze', palette: { accent: '#D9844A', accentFg: '#100E0D', accent2: '#7A5A44', bg: '#100E0D', bgSoft: '#181513', ink: '#F5F1EC', inkSoft: '#BCB3AA', rule: '#2C2622' } },
    { id: 'rosso', name: 'Rosso', palette: { accent: '#F0646A', accentFg: '#0D0E12', accent2: '#5A6270', bg: '#0E0F11', bgSoft: '#16181B', ink: '#F3F4F6', inkSoft: '#A6ACB5', rule: '#2A2D32' } },
  ],
  // Pressure washing (Xander, approved 2026-11-18, mockup claude.ai/artifact/Bu2LvYcwRxDbUbUbYQG3a5,
  // names W47 to W50). accent2 is the lime "clean line" and the emphasis on the dark bands.
  'pressure-washing': [
    { id: 'fresh-concrete', name: 'Fresh Concrete', palette: { accent: '#0B6E8F', accentFg: '#FFFFFF', accent2: '#C7F25A', bg: '#F6F7F5', bgSoft: '#EAEDEA', ink: '#172026', inkSoft: '#4E5A61', rule: '#D9DEDB' } },
    { id: 'clear-water', name: 'Clear Water', palette: { accent: '#1062B0', accentFg: '#FFFFFF', accent2: '#7FD8F5', bg: '#FFFFFF', bgSoft: '#EEF4F7', ink: '#0F1E2B', inkSoft: '#4A5D6C', rule: '#D8E3EA' } },
    { id: 'safety-orange', name: 'Safety Orange', palette: { accent: '#B8460B', accentFg: '#FFFFFF', accent2: '#F2C230', bg: '#FAFAF8', bgSoft: '#EFEFEB', ink: '#1E2225', inkSoft: '#565C61', rule: '#DFDFD9' } },
    { id: 'brick-paver', name: 'Brick & Paver', palette: { accent: '#9C3B2A', accentFg: '#FFFFFF', accent2: '#E8B04A', bg: '#FCFAF7', bgSoft: '#F3EEE8', ink: '#23201D', inkSoft: '#5E5650', rule: '#E4DDD4' } },
  ],
};

/** The presets for one trade template, or [] when it has none (health, a custom vertical). */
/**
 * Palettes that belong to a second template of an industry, keyed by the template's id (the
 * Studio's Colors drawer reads them for that template). Kept apart from COLOR_PRESETS on purpose:
 * those are also what a lead picks in the sales preview, per industry, and a template's own
 * palettes are not offered there (colorPresetById does not find them).
 *
 * HVAC Full frame (Xander approved the mockup's four on 2026-11-28; Copper Coil is its default).
 * `ink` is the solid block every headline sits on (--ink-panel) and the body text; `accent2` is
 * the emphasis on those blocks, so it is light; `accent` is the buttons.
 */
export const TEMPLATE_COLOR_PRESETS: Record<string, ColorPreset[]> = {
  'hvac-frame': [
    { id: 'copper-coil', name: 'Copper Coil', palette: { accent: '#B44A26', accentFg: '#FFFFFF', accent2: '#F0A27F', bg: '#F7F5F2', bgSoft: '#ECE8E2', ink: '#1E2B2F', inkSoft: '#535A5F', rule: '#D9D3CA' } },
    { id: 'glacier-blue', name: 'Glacier Blue', palette: { accent: '#1C6FD1', accentFg: '#FFFFFF', accent2: '#8DBDF5', bg: '#F5F8FB', bgSoft: '#E6EDF3', ink: '#0F2A45', inkSoft: '#4A5866', rule: '#D2DCE5' } },
    { id: 'frame-evergreen', name: 'Evergreen', palette: { accent: '#2E7A4D', accentFg: '#FFFFFF', accent2: '#9ED6B0', bg: '#F6F7F3', bgSoft: '#E8ECE3', ink: '#17332B', inkSoft: '#4F5953', rule: '#D5DBD0' } },
    { id: 'signal-yellow', name: 'Signal Yellow', palette: { accent: '#F0BE2C', accentFg: '#1C1C1C', accent2: '#F5CF5E', bg: '#FAFAF7', bgSoft: '#EEEEE8', ink: '#1C1C1C', inkSoft: '#565656', rule: '#DDDDD6' } },
  ],
  // Roofing Horizon (Xander approved the mockup's four on 2026-11-28; Brick is its default). A white
  // ground with wide photos: `accent` is the buttons, the eyebrow bars and (as --accent-text) the
  // emphasis words and links; `ink` is the text and the source of the footer's panel; `accent2` is the
  // phone and column heads on that panel, so it is light.
  'roofing-horizon': [
    { id: 'horizon-brick', name: 'Brick', palette: { accent: '#A63A24', accentFg: '#FFFFFF', accent2: '#F2B66D', bg: '#FFFFFF', bgSoft: '#F4F1EE', ink: '#1F1B19', inkSoft: '#5A514C', rule: '#E3DCD6' } },
    { id: 'horizon-storm-blue', name: 'Storm Blue', palette: { accent: '#245A92', accentFg: '#FFFFFF', accent2: '#9CC7F2', bg: '#FFFFFF', bgSoft: '#EEF3F8', ink: '#13202D', inkSoft: '#4B5A69', rule: '#D7E0E9' } },
    { id: 'horizon-slate-copper', name: 'Slate & Copper', palette: { accent: '#9B4E1C', accentFg: '#FFFFFF', accent2: '#E9B57A', bg: '#FFFDFA', bgSoft: '#F4EEE7', ink: '#24211E', inkSoft: '#5C544C', rule: '#E4DCD2' } },
    { id: 'horizon-pine', name: 'Pine', palette: { accent: '#2B6B49', accentFg: '#FFFFFF', accent2: '#E7BE62', bg: '#FFFFFF', bgSoft: '#EEF3EF', ink: '#17211B', inkSoft: '#4B5A51', rule: '#D6E0D9' } },
  ],
  // Plumbing Front desk (the mockup Xander approved on 2026-11-28 shows Plumbing's own four; Harbor
  // is its default). White ground: `accent` is the buttons, the short rules and (as --accent-text)
  // the emphasis words, eyebrows and links; `bgSoft` is the form's surface and the closing band.
  // Front desk draws no dark panel, so `accent2` is unused here and kept as Plumbing's.
  'plumbing-desk': [
    { id: 'desk-harbor', name: 'Harbor', palette: { accent: '#1E6FA8', accentFg: '#FFFFFF', accent2: '#6FC4F5', bg: '#FFFFFF', bgSoft: '#EEF4F8', ink: '#10212E', inkSoft: '#4C6274', rule: '#D7E3EC' } },
    { id: 'desk-navy-gold', name: 'Navy & Gold', palette: { accent: '#1E3A8A', accentFg: '#FFFFFF', accent2: '#FBBF24', bg: '#FFFFFF', bgSoft: '#F1F4FA', ink: '#0F172A', inkSoft: '#4B5568', rule: '#DCE3EE' } },
    { id: 'desk-aqua', name: 'Aqua', palette: { accent: '#0F766E', accentFg: '#FFFFFF', accent2: '#5EEAD4', bg: '#FFFFFF', bgSoft: '#ECF6F4', ink: '#0B2422', inkSoft: '#47605C', rule: '#D3E6E2' } },
    { id: 'desk-copper-pipe', name: 'Copper Pipe', palette: { accent: '#A8481F', accentFg: '#FFFFFF', accent2: '#F4B183', bg: '#FFFFFF', bgSoft: '#F7F2ED', ink: '#14202B', inkSoft: '#52606B', rule: '#E6DDD4' } },
  ],
  // Car detailing Lanes (Xander approved the mockup's four on 2026-11-28; Champagne is its default).
  // Light versions of Detail's own four, named after them: a white ground, `accent` the buttons and
  // the closing band (accentFg its text), `--accent-text` the emphasis, prices and links; accent2 is
  // the Standard template's own accent, kept for the palette's name.
  'car-detailing-lanes': [
    { id: 'lanes-champagne', name: 'Champagne', palette: { accent: '#86652A', accentFg: '#FFFFFF', accent2: '#C9A14B', bg: '#FFFFFF', bgSoft: '#F5F2EB', ink: '#16171B', inkSoft: '#55575E', rule: '#E2DDD2' } },
    { id: 'lanes-ice', name: 'Ice', palette: { accent: '#2B5F8A', accentFg: '#FFFFFF', accent2: '#6CA3D0', bg: '#FFFFFF', bgSoft: '#EEF3F7', ink: '#131A22', inkSoft: '#4F5A66', rule: '#D8E1E9' } },
    { id: 'lanes-bronze', name: 'Bronze', palette: { accent: '#9E4E1E', accentFg: '#FFFFFF', accent2: '#D9844A', bg: '#FFFFFF', bgSoft: '#F6F0EB', ink: '#1D1815', inkSoft: '#5C524B', rule: '#E6DCD3' } },
    { id: 'lanes-rosso', name: 'Rosso', palette: { accent: '#B02A30', accentFg: '#FFFFFF', accent2: '#F0646A', bg: '#FFFFFF', bgSoft: '#F4F2F2', ink: '#17181B', inkSoft: '#56585E', rule: '#E1DDDD' } },
  ],
  // Lawn Plan bar (Xander, 2026-11-28: "Lawn's four"): Lawn Care's own four palettes, the same names
  // and values, Meadow first. A white page: `accent` is the buttons, the chosen plan and the closing
  // band (with `accentFg` on it), and (as --accent-text) the emphasis words and links; `bgSoft` is the
  // form panel and the rating panel. `accent2` has no place on this template.
  'lawn-planbar': [
    { id: 'planbar-meadow', name: 'Meadow', palette: { accent: '#2F7A33', accentFg: '#FFFFFF', accent2: '#E8B33A', bg: '#FCFCF8', bgSoft: '#EFF3E9', ink: '#16251A', inkSoft: '#4C5F50', rule: '#D8E2D0' } },
    { id: 'planbar-sage', name: 'Sage', palette: { accent: '#4A7656', accentFg: '#FFFFFF', accent2: '#E9C46A', bg: '#FBFAF6', bgSoft: '#EEF0E8', ink: '#1F2A22', inkSoft: '#56625A', rule: '#DADFD2' } },
    { id: 'planbar-harvest', name: 'Harvest', palette: { accent: '#A3501C', accentFg: '#FFFFFF', accent2: '#F2C14E', bg: '#FCFAF5', bgSoft: '#F4EEE2', ink: '#2A2117', inkSoft: '#625544', rule: '#E4DACA' } },
    { id: 'planbar-pine-sky', name: 'Pine & Sky', palette: { accent: '#1F6B4F', accentFg: '#FFFFFF', accent2: '#9BD3F0', bg: '#FBFCFB', bgSoft: '#EBF3F1', ink: '#12232A', inkSoft: '#4A5E60', rule: '#D5E3DF' } },
  ],
};

/** A template's colour presets: its own, else its industry's (a Standard's id is its industry's). */
export function presetsForTemplate(vertical: VerticalId | string | null | undefined): ColorPreset[] {
  if (!vertical) return [];
  return TEMPLATE_COLOR_PRESETS[vertical] ?? COLOR_PRESETS[vertical as VerticalId] ?? [];
}

/** The template default (the approved template palette), or null when the trade has no presets. */
export function defaultColorPreset(vertical: VerticalId | string | null | undefined): ColorPreset | null {
  return presetsForTemplate(vertical)[0] ?? null;
}

/** A preset by id, with the trade it belongs to. */
export function colorPresetById(id: string | null | undefined): { vertical: VerticalId; preset: ColorPreset } | null {
  if (!id) return null;
  for (const [vertical, list] of Object.entries(COLOR_PRESETS)) {
    const preset = list?.find((p) => p.id === id);
    if (preset) return { vertical: vertical as VerticalId, preset };
  }
  return null;
}

const norm = (x: unknown) => (typeof x === 'string' ? x.trim().toLowerCase() : '');

/** The trade's preset whose eight slots all equal `palette` (case-insensitive), else null ("Current colors"). */
export function matchColorPreset(
  vertical: VerticalId | string | null | undefined,
  palette: Partial<Record<PaletteSlot, string | null | undefined>> | null | undefined,
): ColorPreset | null {
  if (!palette) return null;
  return presetsForTemplate(vertical).find((p) => PALETTE_SLOTS.every((s) => norm(p.palette[s]) === norm(palette[s]))) ?? null;
}
