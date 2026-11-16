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
import type { PresetPalette } from '@/data/palette-presets';

export function withColorPreset(edits: Record<string, unknown>, palette: PresetPalette): Record<string, unknown> {
  const kept = Object.fromEntries(
    Object.entries(edits).filter(([k]) => !k.startsWith('brand.palette.') && !k.startsWith('sectionStyles.')),
  );
  return { ...kept, 'brand.palette': { ...palette } };
}
