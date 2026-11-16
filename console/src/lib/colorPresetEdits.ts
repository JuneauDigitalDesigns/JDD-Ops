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
import { matchColorPreset, type PresetPalette } from '@/data/palette-presets';
import { presetFor, type VerticalId } from '@/lib/verticals';

export function withColorPreset(edits: Record<string, unknown>, palette: PresetPalette): Record<string, unknown> {
  const kept = Object.fromEntries(
    Object.entries(edits).filter(([k]) => !k.startsWith('brand.palette.') && !k.startsWith('sectionStyles.')),
  );
  return { ...kept, 'brand.palette': { ...palette } };
}

/**
 * The palette a fresh Studio session starts from. The template owns the palette, so the Studio seeds
 * it as an edit (which outranks the imported site). That used to be the template default, always,
 * which hid a colour preset carried over from the lead (lib/leadFacts.ts leadSitePatch). Now the
 * imported palette is kept when it is one of this template's presets; anything else (a client's own
 * onboarding colours, another trade's preset) still starts from the template default, as before.
 */
export function studioSeedPalette(vertical: VerticalId, seed: { brand?: { palette?: unknown } } | null | undefined): PresetPalette {
  const hit = matchColorPreset(vertical, (seed?.brand?.palette ?? null) as Partial<PresetPalette> | null);
  return { ...(hit?.palette ?? (presetFor(vertical).brand.palette as PresetPalette)) };
}
