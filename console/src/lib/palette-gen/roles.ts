/**
 * What each palette slot does on each template, for "Colors from a logo" (Xander approved the mockup
 * on 2026-11-28, claude.ai/artifact/6b4tSqxfpZWXu6a9cGdZHS, and with it relaxed D3: a palette that is
 * not a preset may go on a site, but only as all eight slots, checked against what THIS template draws).
 *
 * The role map is read three ways, so it is one authority:
 *   - the Sonnet brief tells the model what each slot paints here, so a brand colour lands where it shows;
 *   - check.ts picks the contrast pairs from it (accent2 is navy text on HVAC Standard, the emphasis on
 *     the dark bands elsewhere, and unused on three templates);
 *   - the option cards label each slot with it.
 *
 * The descriptions come from the comments in data/palette-presets.ts, written when each template's
 * presets were approved. A template with no entry here gets no "From a logo" tab.
 *
 * CLIENT-SAFE.
 */
import type { PaletteSlot } from '@/data/palette-presets';

/** How accent2 is drawn: as text on the light ground, as text on the dark bands, or not at all. */
export type Accent2Role = 'structure' | 'onInk' | 'secondary' | 'unused';

export type TemplatePaletteRoles = {
  /** The template's name as the Studio shows it. */
  name: string;
  /** A dark site: `bg` is near-black and `ink` near-white (Car detailing Standard). */
  dark: boolean;
  accent2: Accent2Role;
  /** Headings on the grounds must clear this (Lanes holds them to 7:1). Default 4.5. */
  inkMin?: number;
  /** What each slot paints on this template: the brief's words, and the cards' labels. */
  slots: Record<PaletteSlot, { label: string; does: string }>;
};

const LIGHT_BASE = {
  accent: { label: 'Buttons', does: 'the buttons and the accent fills; also the links and emphasis words, darkened as needed to read as text' },
  accentFg: { label: 'Button text', does: 'the text on the buttons (white on a deep accent, near-black on a light one)' },
  bg: { label: 'Page', does: 'the page ground; keep it white or very near white' },
  bgSoft: { label: 'Soft bands', does: 'the alternate bands and cards; a faint tint of the ground' },
  ink: { label: 'Text, dark bands', does: 'the body and heading text, and the source of the dark bands (hero, closing band, footer)' },
  inkSoft: { label: 'Muted text', does: 'secondary text on the page and on the soft bands' },
  rule: { label: 'Lines', does: 'hairlines and card borders; a little darker than the soft bands' },
} as const;

const ON_INK = { label: 'Emphasis on dark', does: 'the emphasis colour on the dark bands (eyebrows, numerals, key words), so it must be light' };
const UNUSED = { label: 'Not used', does: 'not drawn on this template; it is kept from the template default' };

export const TEMPLATE_PALETTE_ROLES: Record<string, TemplatePaletteRoles> = {
  hvac: {
    name: 'HVAC Standard', dark: false, accent2: 'structure',
    slots: { ...LIGHT_BASE, accent2: { label: 'Eyebrows, hero', does: 'navy-type structure: the hero band, eyebrows and section heads on the light ground, so it must be deep' } },
  },
  roofing: { name: 'Roofing Standard', dark: false, accent2: 'onInk', slots: { ...LIGHT_BASE, accent2: ON_INK } },
  plumbing: { name: 'Plumbing Standard', dark: false, accent2: 'onInk', slots: { ...LIGHT_BASE, accent2: ON_INK } },
  'lawn-care': { name: 'Lawn Care Standard', dark: false, accent2: 'onInk', slots: { ...LIGHT_BASE, accent2: ON_INK } },
  'pressure-washing': {
    name: 'Pressure Washing Standard', dark: false, accent2: 'onInk',
    slots: { ...LIGHT_BASE, accent2: { label: 'Clean line', does: 'the bright "clean line" and the emphasis on the dark bands, so it must be light' } },
  },
  'car-detailing': {
    name: 'Car Detailing Standard', dark: true, accent2: 'secondary',
    slots: {
      accent: { label: 'Accent', does: 'the buttons, prices and emphasis on a dark site; a metallic or bright tone that reads on near-black' },
      accentFg: { label: 'Button text', does: 'the text on the buttons, usually the near-black ground' },
      accent2: { label: 'Second tone', does: 'a quiet secondary tone for small details; never text' },
      bg: { label: 'Page (dark)', does: 'the near-black page ground' },
      bgSoft: { label: 'Soft bands', does: 'the panels, a step lighter than the ground' },
      ink: { label: 'Text', does: 'the near-white text' },
      inkSoft: { label: 'Muted text', does: 'secondary text, a light grey' },
      rule: { label: 'Lines', does: 'hairlines, a little lighter than the panels' },
    },
  },
  'hvac-frame': {
    name: 'HVAC Full frame', dark: false, accent2: 'onInk',
    slots: { ...LIGHT_BASE, ink: { label: 'Text, blocks', does: 'the solid block every headline sits on, and the body text' }, accent2: { label: 'Emphasis on blocks', does: 'the emphasis on the solid ink blocks, so it must be light' } },
  },
  'roofing-horizon': {
    name: 'Roofing Horizon', dark: false, accent2: 'onInk',
    slots: { ...LIGHT_BASE, ink: { label: 'Text, footer', does: 'the text and the source of the footer panel' }, accent2: { label: 'Footer heads', does: 'the phone number and column heads on the footer panel, so it must be light' } },
  },
  'plumbing-desk': { name: 'Plumbing Front desk', dark: false, accent2: 'unused', slots: { ...LIGHT_BASE, bgSoft: { label: 'Form, closing band', does: "the form's surface and the closing band" }, accent2: UNUSED } },
  'car-detailing-lanes': {
    name: 'Car Detailing Lanes', dark: false, accent2: 'unused', inkMin: 7,
    slots: { ...LIGHT_BASE, accent: { label: 'Buttons, closing band', does: 'the buttons and the closing band; emphasis, prices and links as text' }, ink: { label: 'Text', does: 'the headings and body text; headings must read at 7:1' }, accent2: UNUSED },
  },
  'lawn-planbar': {
    name: 'Lawn Care Plan bar', dark: false, accent2: 'unused',
    slots: { ...LIGHT_BASE, accent: { label: 'Buttons, chosen plan', does: 'the buttons, the chosen plan and the closing band; emphasis and links as text' }, bgSoft: { label: 'Panels', does: 'the form panel and the rating panel' }, accent2: UNUSED },
  },
};

/** A template's role map, or null when it has none (no "From a logo" tab). */
export function paletteRolesFor(templateId: string | null | undefined): TemplatePaletteRoles | null {
  return (templateId && TEMPLATE_PALETTE_ROLES[templateId]) || null;
}
