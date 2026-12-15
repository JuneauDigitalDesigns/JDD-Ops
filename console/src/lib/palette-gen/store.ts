/**
 * The Colors drawer's palette history, saved per client (Xander, 2026-12-15: "the generated colors
 * should be recorded and stay and be accessible by batch inside the colors drawer ... across every
 * template. And when a color is selected, it should persist").
 *
 * Until now the logo, its colours and every batch lived only in the browser tab, so a reload, leaving
 * the client or switching templates lost them. They now live beside the client's site.ts:
 *   - `clients/{slug}/palette-history.json`: the colours, the note, every batch (oldest first, the
 *     last MAX_BATCHES kept) with the template each was made for, and the pick;
 *   - `clients/{slug}/palette-logo.png`: the logo as it was sent (the browser's 1024px copy).
 * Console-only, like `.draft.json`: nothing here is exported or read by onboard.js.
 *
 * The pick is the generated palette last applied with "Use these colors": its name and its SOURCE
 * (the palette as generated, with the template it was made for). The site's own record of the pick,
 * `_meta.generatedPalette`, is stripped by every export, so after a Deploy this is the only place its
 * name survives (lib/colorPresetEdits.ts wornGenerated).
 *
 * A trade mockup is filled for one lead at a time: its history belongs to that lead's preview session
 * (lib/mockups.ts). A history from another session reads as empty, and the next write replaces it, so
 * one lead's palettes never show on the next lead's site build. Promote carries the history to the
 * new client (promotePaletteFiles). A real client's session is null.
 *
 * Only the generate route appends batches, from answers it checked itself; the drawer can write the
 * colours, the note, the logo and the pick, each validated here.
 *
 * Node file access with the folder passed in, so tests run on a temp folder. Not for the browser.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, unlinkSync, writeFileSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PALETTE_SLOTS, type PresetPalette } from '@/data/palette-presets';
import { NOTE_MAX, type PaletteOption, type PickedColor } from './generate';
import { paletteRolesFor } from './roles';

export const STORE_FILE = 'palette-history.json';
export const LOGO_FILE = 'palette-logo.png';
export const MAX_BATCHES = 40;
export const MAX_CHIPS = 16;
export const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export type StoredChip = { hex: string; share: number | null; source: PickedColor['source']; background: boolean; on: boolean };
export type StoredBatch = {
  /** 1, 2, 3…: never reused, so "Batch 4" stays Batch 4 after older batches roll off. */
  n: number;
  at: string;
  /** The template the batch was made for: its options' palettes are sources for this template. */
  templateId: string;
  /** The logo it was made from (logoIdOf), so a new logo's first batch can start from the logo. */
  logoId: string | null;
  note: string;
  options: PaletteOption[];
};
export type StoredPick = { name: string; source: PresetPalette; templateId: string; at: string };
export type PaletteStore = {
  v: 1;
  session: string | null;
  logoId: string | null;
  colors: StoredChip[];
  note: string;
  batches: StoredBatch[];
  pick: StoredPick | null;
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function emptyStore(session: string | null): PaletteStore {
  return { v: 1, session, logoId: null, colors: [], note: '', batches: [], pick: null };
}

/** A short id for a logo's bytes: the same image always gets the same id. */
export function logoIdOf(bytes: Buffer): string {
  return createHash('sha1').update(bytes).digest('hex').slice(0, 12);
}

/** A session as the drawer sends it: a short string, or null for a real client. */
export function cleanSession(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim() && raw.length <= 128 ? raw.trim() : null;
}

export function cleanChips(raw: unknown): StoredChip[] {
  if (!Array.isArray(raw)) return [];
  const out: StoredChip[] = [];
  for (const c of raw as Record<string, unknown>[]) {
    if (!c || typeof c.hex !== 'string' || !HEX.test(c.hex)) continue;
    const hex = c.hex.toUpperCase();
    if (out.some((x) => x.hex === hex)) continue;
    out.push({
      hex,
      share: typeof c.share === 'number' && c.share >= 0 && c.share <= 1 ? c.share : null,
      source: c.source === 'picked' || c.source === 'hand' ? c.source : 'image',
      background: c.background === true,
      on: c.on !== false,
    });
    if (out.length >= MAX_CHIPS) break;
  }
  return out;
}

const cleanPalette = (raw: unknown): PresetPalette | null => {
  const p = raw as Record<string, unknown> | null;
  if (!p || typeof p !== 'object' || !PALETTE_SLOTS.every((s) => typeof p[s] === 'string' && HEX.test(p[s] as string))) return null;
  return Object.fromEntries(PALETTE_SLOTS.map((s) => [s, (p[s] as string).toUpperCase()])) as PresetPalette;
};

/** A pick as the drawer sends it, or null when it isn't one (a missing slot, an unknown template). */
export function cleanPick(raw: unknown, now = new Date()): StoredPick | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return null;
  const name = typeof r.name === 'string' ? r.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
  const source = cleanPalette(r.source);
  const templateId = typeof r.templateId === 'string' && paletteRolesFor(r.templateId) ? r.templateId : null;
  if (!name || !source || !templateId) return null;
  return { name, source, templateId, at: now.toISOString() };
}

function isStore(x: unknown): x is PaletteStore {
  const s = x as Partial<PaletteStore> | null;
  return !!s && s.v === 1 && Array.isArray(s.batches) && Array.isArray(s.colors) && typeof s.note === 'string';
}

/** The client's history, or an empty one (none yet, unreadable, or another session's). */
export function readStore(dir: string, session: string | null): PaletteStore {
  try {
    const file = resolve(dir, STORE_FILE);
    if (!existsSync(file)) return emptyStore(session);
    const s = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    if (!isStore(s) || (s.session ?? null) !== session) return emptyStore(session);
    return s;
  } catch {
    return emptyStore(session);
  }
}

/** The saved logo, when the history has one and its file is there. */
export function readLogo(dir: string, store: PaletteStore): Buffer | null {
  if (!store.logoId) return null;
  try {
    const file = resolve(dir, LOGO_FILE);
    return existsSync(file) ? readFileSync(file) : null;
  } catch {
    return null;
  }
}

function writeStore(dir: string, store: PaletteStore): void {
  const file = resolve(dir, STORE_FILE);
  const tmp = resolve(dir, `.${STORE_FILE}.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(store), 'utf8');
  renameSync(tmp, file);
}

function writeLogo(dir: string, bytes: Buffer): string {
  const tmp = resolve(dir, `.${LOGO_FILE}.${process.pid}.tmp`);
  writeFileSync(tmp, bytes);
  renameSync(tmp, resolve(dir, LOGO_FILE));
  return logoIdOf(bytes);
}

/** The drawer's inputs: any of the colours, the note, the logo (null takes it away). */
export function saveInputs(
  dir: string,
  session: string | null,
  patch: { colors?: unknown; note?: unknown; logo?: Buffer | null },
): PaletteStore {
  const store = readStore(dir, session);
  if (patch.colors !== undefined) store.colors = cleanChips(patch.colors);
  if (patch.note !== undefined) store.note = typeof patch.note === 'string' ? patch.note.slice(0, NOTE_MAX) : '';
  if (patch.logo !== undefined) {
    if (patch.logo && patch.logo.length <= LOGO_MAX_BYTES) store.logoId = writeLogo(dir, patch.logo);
    else if (patch.logo === null) {
      store.logoId = null;
      try { unlinkSync(resolve(dir, LOGO_FILE)); } catch { /* not there */ }
    }
  }
  writeStore(dir, store);
  return store;
}

/** A batch the generate route made and checked, appended to the history (with its logo). */
export function appendBatch(
  dir: string,
  session: string | null,
  input: { templateId: string; options: PaletteOption[]; note: string; logo?: Buffer | null },
  now = new Date(),
): { store: PaletteStore; batch: StoredBatch } {
  const store = readStore(dir, session);
  if (input.logo && input.logo.length <= LOGO_MAX_BYTES) store.logoId = writeLogo(dir, input.logo);
  const last = store.batches[store.batches.length - 1];
  const batch: StoredBatch = {
    n: (last?.n ?? 0) + 1,
    at: now.toISOString(),
    templateId: input.templateId,
    logoId: store.logoId,
    note: input.note.slice(0, NOTE_MAX),
    options: input.options,
  };
  store.batches = [...store.batches, batch].slice(-MAX_BATCHES);
  writeStore(dir, store);
  return { store, batch };
}

/** The palette last applied with "Use these colors" (null forgets it). */
export function savePick(dir: string, session: string | null, pick: StoredPick | null): PaletteStore {
  const store = readStore(dir, session);
  store.pick = pick;
  writeStore(dir, store);
  return store;
}

/** Does this logo already have a batch? The first batch for a new logo starts from its colours. */
export function logoHasBatch(store: PaletteStore, logoId: string | null): boolean {
  return !!logoId && store.batches.some((b) => b.logoId === logoId);
}

/**
 * Promote: the mockup's history, when it is this lead's, becomes the new client's (session null), so
 * the palette picked during the site build keeps its name and its batches on the real client.
 */
export function promotePaletteFiles(fromDir: string, toDir: string, session: string): boolean {
  const store = readStore(fromDir, session);
  if (!store.batches.length && !store.pick && !store.logoId) return false;
  const logo = readLogo(fromDir, store);
  if (logo) copyFileSync(resolve(fromDir, LOGO_FILE), resolve(toDir, LOGO_FILE));
  writeStore(toDir, { ...store, session: null, logoId: logo ? store.logoId : null });
  return true;
}
