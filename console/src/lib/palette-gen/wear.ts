/**
 * A palette made from the logo, worn on any template (Xander, 2026-12-15: "the generated colors should
 * be ... accessible across every template", and "when a color is selected, it should persist").
 *
 * A generated palette has a SOURCE: the eight colours as Sonnet's answer was checked and fixed for the
 * template it was made for. On any other template it is WORN: accent2 set to that template's default
 * where the template doesn't draw it, then put through the same checker and fixer as a fresh answer,
 * against that template's pairs (check.ts, fix.ts). So a palette never goes on a template unchecked,
 * and on its own template the worn palette IS the source, byte for byte (it already passes).
 *
 * Wearing always starts from the source, never from a palette already worn elsewhere, so switching
 * HVAC Standard → Full frame → Standard comes back to exactly the palette that was picked.
 *
 * Pure and CLIENT-SAFE.
 */
import {
  defaultColorPreset, matchColorPreset, presetsForTemplate, type PaletteSlot, type PresetPalette,
} from '@/data/palette-presets';
import { paletteRolesFor } from './roles';
import { fixPalette, type PaletteFix } from './fix';
import type { PairCheck } from './check';

export type WornPalette = {
  palette: PresetPalette;
  /** What this template needed changed, relative to the source. Empty on the source's own template. */
  fixes: PaletteFix[];
  pairs: Pick<PairCheck, 'label' | 'fg' | 'bg' | 'ratio' | 'min' | 'pass'>[];
  /** False when no fix could make it readable here: it is not offered on this template. */
  ok: boolean;
};

/** `source` as worn on `templateId`, or null when the template has no role map. */
export function wearOn(source: PresetPalette, templateId: string): WornPalette | null {
  const roles = paletteRolesFor(templateId);
  if (!roles) return null;
  const unusedAccent2 = roles.accent2 === 'unused' ? defaultColorPreset(templateId)?.palette.accent2 : undefined;
  const r = fixPalette(unusedAccent2 ? { ...source, accent2: unusedAccent2 } : source, roles);
  return {
    palette: r.palette,
    fixes: r.fixes,
    pairs: r.pairs.map(({ label, fg, bg, ratio, min, pass }) => ({ label, fg, bg, ratio, min, pass })),
    ok: r.ok,
  };
}

const norm = (x: unknown) => (typeof x === 'string' ? x.trim().toLowerCase() : '');

/** Two palettes equal slot for slot (case aside); a missing slot is never equal. */
export function samePalette(
  a: Partial<Record<PaletteSlot, unknown>> | null | undefined,
  b: Partial<Record<PaletteSlot, unknown>> | null | undefined,
): boolean {
  if (!a || !b) return false;
  return (['accent', 'accentFg', 'accent2', 'bg', 'bgSoft', 'ink', 'inkSoft', 'rule'] as const)
    .every((s) => norm(a[s]) !== '' && norm(a[s]) === norm(b[s]));
}

/** A generated palette by its name and source, wherever the site's record of it came from. */
export type GeneratedPick = { name: string; source: PresetPalette };

/**
 * The palette a template switch leaves on the site, or null for the new template's default (which
 * is what a switch always did, and still does for anything that isn't a pick):
 *   1. a preset of the old template → the new template's preset of the SAME NAME, when it has one
 *      (the second templates reuse their industry's names: Harbor on Plumbing stays Harbor on Front
 *      desk), else the default;
 *   2. a palette made from the logo that the site wears now → the same palette, worn on the new
 *      template (from its source), or the default if it can't be made readable there;
 *   3. anything else (a client's own onboarding colours, "Current colors") → the default.
 */
export function carryPalette(input: {
  current: Partial<Record<PaletteSlot, unknown>> | null | undefined;
  fromTemplate: string | null;
  toTemplate: string;
  generated: GeneratedPick | null;
}): { palette: PresetPalette; generated: GeneratedPick | null } | null {
  const hit = input.fromTemplate ? matchColorPreset(input.fromTemplate, input.current as Partial<PresetPalette> | null) : null;
  if (hit) {
    const same = presetsForTemplate(input.toTemplate).find((p) => p.name.toLowerCase() === hit.name.toLowerCase());
    return same ? { palette: { ...same.palette }, generated: null } : null;
  }
  if (input.generated) {
    const worn = wearOn(input.generated.source, input.toTemplate);
    return worn?.ok ? { palette: worn.palette, generated: input.generated } : null;
  }
  return null;
}
