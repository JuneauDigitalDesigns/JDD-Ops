/**
 * The Studio's edit for picking a colour preset (data/palette-presets.ts; Xander, 2026-11-15).
 *
 * The whole palette is written as one `brand.palette` edit. Two kinds of older edit are dropped with
 * it, because either would quietly undo part of the pick:
 *   - leaf palette edits (`brand.palette.accent`), which applyEdits re-applies on top of the whole one;
 *   - per-section overrides (`sectionStyles.*`), written by the removed hover editor, which would keep
 *     a section in its old colours. Applying a template already drops these for the same reason.
 * The palette is copied, so later edits never mutate the preset table.
 *
 * Pure and CLIENT-SAFE.
 */
import { matchColorPreset, PALETTE_SLOTS, type PresetPalette } from '@/data/palette-presets';
import { presetFor, type VerticalId } from '@/lib/verticals';

export function withColorPreset(edits: Record<string, unknown>, palette: PresetPalette): Record<string, unknown> {
  const kept = Object.fromEntries(
    Object.entries(edits).filter(([k]) => !k.startsWith('brand.palette.') && !k.startsWith('sectionStyles.')),
  );
  return { ...kept, 'brand.palette': { ...palette } };
}

/**
 * A palette made by the Colors drawer's "From a logo" tab, with the name it was shown under (Xander,
 * 2026-11-28, D2 as answered: a generated palette is applied only by "Use these colors", and it keeps
 * its name with the site instead of showing as "Current colors").
 *
 * Kept in the site's `_meta.generatedPalette`, a console-only mark (lib/mockups.ts SITE_BUILD_MARKS
 * strips it from every export, as onboard.js's guard does). The name belongs to the palette, not to
 * the site: it shows only while brand.palette still equals the stored palette, slot for slot, the same
 * rule that finds a preset (matchColorPreset). Pick a preset, or change a colour, and it stops showing.
 */
export const GENERATED_PALETTE_MARK = 'generatedPalette';
export type GeneratedPaletteMark = { name: string; palette: PresetPalette };

const norm = (x: unknown) => (typeof x === 'string' ? x.trim().toLowerCase() : '');
const samePalette = (a: Partial<Record<string, unknown>> | null | undefined, b: Partial<Record<string, unknown>> | null | undefined) =>
  !!a && !!b && PALETTE_SLOTS.every((s) => norm(a[s]) !== '' && norm(a[s]) === norm(b[s]));

/** The site's stored generated palette, or null. */
export function generatedPaletteMark(site: { _meta?: unknown } | null | undefined): GeneratedPaletteMark | null {
  const m = (site?._meta as Record<string, unknown> | undefined)?.[GENERATED_PALETTE_MARK] as Partial<GeneratedPaletteMark> | undefined;
  if (!m || typeof m.name !== 'string' || !m.name.trim() || !m.palette) return null;
  if (!PALETTE_SLOTS.every((s) => typeof m.palette![s] === 'string')) return null;
  return { name: m.name.trim(), palette: m.palette as PresetPalette };
}

/** The generated palette's name when the site still wears it, else null. */
export function generatedPaletteName(site: { _meta?: unknown; brand?: { palette?: unknown } } | null | undefined): string | null {
  const m = generatedPaletteMark(site);
  return m && samePalette(m.palette, site?.brand?.palette as Record<string, unknown> | undefined) ? m.name : null;
}

/** "Use these colors": the palette and its name, as one edit (so one undo step puts both back). */
export function withGeneratedPalette(edits: Record<string, unknown>, palette: PresetPalette, name: string): Record<string, unknown> {
  return { ...withColorPreset(edits, palette), [`_meta.${GENERATED_PALETTE_MARK}`]: { name: name.trim(), palette: { ...palette } } };
}

/**
 * The palette a fresh Studio session starts from. The template owns the palette, so the Studio seeds
 * it as an edit (which outranks the imported site). That used to be the template default, always,
 * which hid a colour preset carried over from the lead (lib/leadFacts.ts leadSitePatch). Now the
 * imported palette is kept when it is one of this template's presets, or a palette made from the logo
 * that still carries its name; anything else (a client's own onboarding colours, another trade's
 * preset) still starts from the template default, as before.
 */
export function studioSeedPalette(vertical: VerticalId, seed: { brand?: { palette?: unknown }; _meta?: unknown } | null | undefined): PresetPalette {
  const hit = matchColorPreset(vertical, (seed?.brand?.palette ?? null) as Partial<PresetPalette> | null);
  if (hit) return { ...hit.palette };
  // A palette made from the logo and named (generatedPaletteName) is the operator's pick too: without
  // this a fresh session would put the template default back over it.
  if (generatedPaletteName(seed)) return { ...(seed!.brand!.palette as PresetPalette) };
  return { ...(presetFor(vertical).brand.palette as PresetPalette) };
}
