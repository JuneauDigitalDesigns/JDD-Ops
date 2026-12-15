'use client';
// The Colors drawer's "From a logo" tab (Studio only). Xander approved the mockup on 2026-11-28
// (claude.ai/artifact/6b4tSqxfpZWXu6a9cGdZHS): upload a logo, keep or change the colours measured from
// it, say what to aim for, and get three palettes for this template from Sonnet, each already
// contrast-checked and fixed (lib/palette-gen). "Use these colors" goes through the Studio's own
// palette edit, one undoable step, exactly like picking a preset.
//
// Saved per client since 2026-12-15 (Xander: "the generated colors should be recorded and stay and be
// accessible by batch ... across every template"). The logo, the colours, the note, every batch and
// the pick live in clients/{slug}/ (lib/palette-gen/store.ts), so a reload, leaving the client or a
// template switch loses nothing. Every batch shows on every template: each palette is WORN on the
// template in view (lib/palette-gen/wear.ts), checked and fixed for its pairs, so nothing goes on a
// template unchecked, and on the template it was made for it is exactly as generated.
//
// The state lives in useFromLogo(), which PageStudio holds and hands to the drawer.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from '@phosphor-icons/react';
import type { Brand } from '@/data/site';
import { PALETTE_SLOTS, type PresetPalette } from '@/data/palette-presets';
import { extractColors } from '@/lib/palette-gen/extract';
import { rgbToHex } from '@/lib/palette-gen/oklch';
import { NOTE_MAX, type PaletteOption, type PickedColor } from '@/lib/palette-gen/generate';
import { paletteRolesFor } from '@/lib/palette-gen/roles';
import { wearOn, type WornPalette } from '@/lib/palette-gen/wear';
import type { StoredBatch, StoredPick, PaletteStore } from '@/lib/palette-gen/store';
import { FROM_LOGO as W } from '@/lib/color-presets-copy';
import { Dots, Thumb, type Swatch } from './ColorThumb';

/** The image sent to the model is at most this wide or tall; colours are measured on a smaller copy. */
const SEND_MAX = 1024;
const MEASURE_MAX = 240;
const HEX = /^#?[0-9A-Fa-f]{6}$/;
const MAX_BATCHES = 40;
/** Chips and note are saved this long after the last change. */
const SAVE_DELAY = 600;

type Chip = { hex: string; share: number | null; source: PickedColor['source']; background: boolean; on: boolean };

/** An image drawn at the size the model gets, and measured on an unsmoothed small copy when asked. */
function rasterize(src: string, measure: boolean): Promise<{ big: HTMLCanvasElement; png: string; found: Chip[] }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const k = Math.min(1, SEND_MAX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || SEND_MAX) * k));
        const h = Math.max(1, Math.round((img.naturalHeight || SEND_MAX / 2) * k));
        const big = document.createElement('canvas');
        big.width = w; big.height = h;
        big.getContext('2d')!.drawImage(img, 0, 0, w, h);
        let found: Chip[] = [];
        if (measure) {
          const m = Math.min(1, MEASURE_MAX / Math.max(w, h));
          const small = document.createElement('canvas');
          small.width = Math.max(1, Math.round(w * m)); small.height = Math.max(1, Math.round(h * m));
          const sx = small.getContext('2d', { willReadFrequently: true })!;
          // Sample pixels, don't average them: a smoothed copy invents in-between colours at every
          // edge (navy on white measured as a 4% grey-blue that is in no logo).
          sx.imageSmoothingEnabled = false;
          sx.drawImage(big, 0, 0, small.width, small.height);
          found = extractColors(sx.getImageData(0, 0, small.width, small.height).data, small.width, small.height)
            .map((c) => ({ ...c, source: 'image' as const, on: !c.background }));
        }
        resolve({ big, png: big.toDataURL('image/png'), found });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('unreadable'));
    img.src = src;
  });
}

export type FromLogoState = ReturnType<typeof useFromLogo>;

export function useFromLogo({ slug, session }: { slug: string; session: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [send, setSend] = useState<string | null>(null);
  const [logoId, setLogoId] = useState<string | null>(null);
  const [chips, setChipsState] = useState<Chip[]>([]);
  const [note, setNoteState] = useState('');
  // Every batch for this client, oldest first, on every template (Xander, 2026-12-15).
  const [batches, setBatches] = useState<StoredBatch[]>([]);
  // The palette last applied with "Use these colors": its name and source (store.ts StoredPick).
  const [pick, setPick] = useState<StoredPick | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const pickCanvas = useRef<HTMLCanvasElement | null>(null);
  // The chips and note as last saved, so a save only goes out when the operator changed them.
  const lastSaved = useRef<string>('');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const post = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch('/api/build/palette/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug, session, ...body }),
    });
    if (!res.ok) throw new Error(`save ${res.status}`);
    return (await res.json()) as { logoId: string | null; pick: StoredPick | null };
  }, [slug, session]);

  // Open on the client's saved history: the logo, its colours, the note, every batch and the pick.
  useEffect(() => {
    let live = true;
    setLoaded(false);
    (async () => {
      try {
        const res = await fetch(`/api/build/palette/store?slug=${encodeURIComponent(slug)}${session ? `&session=${encodeURIComponent(session)}` : ''}`);
        if (!res.ok) throw new Error(String(res.status));
        const { store, logo } = (await res.json()) as { store: PaletteStore; logo: string | null };
        if (!live) return;
        setChipsState(store.colors);
        setNoteState(store.note);
        setBatches(store.batches);
        setPick(store.pick);
        setLogoId(store.logoId);
        lastSaved.current = JSON.stringify({ colors: store.colors, note: store.note });
        if (logo) {
          const r = await rasterize(logo, false);
          if (!live) return;
          pickCanvas.current = r.big;
          setPreview(r.png);
          setSend(r.png.slice(r.png.indexOf(',') + 1));
        } else {
          pickCanvas.current = null;
          setPreview(null);
          setSend(null);
        }
      } catch {
        if (live) setNotice(W.loadFailed);
      } finally {
        if (live) setLoaded(true);
      }
    })();
    return () => { live = false; };
  }, [slug, session]);

  // Chips and note save themselves a moment after the last change (never while still loading).
  useEffect(() => {
    if (!loaded) return;
    const now = JSON.stringify({ colors: chips, note });
    if (now === lastSaved.current) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      post({ colors: chips, note }).then(() => { lastSaved.current = now; }).catch(() => { /* retried on the next change */ });
    }, SAVE_DELAY);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [chips, note, loaded, post]);

  const load = useCallback((file: File) => {
    setError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const r = await rasterize(reader.result as string, true);
        const data = r.png.slice(r.png.indexOf(',') + 1);
        pickCanvas.current = r.big;
        setPreview(r.png);
        setSend(data);
        setChipsState(r.found);
        // Saved at once with its colours; the batches stay (they are the client's, on every logo).
        lastSaved.current = JSON.stringify({ colors: r.found, note });
        post({ logo: data, colors: r.found, note }).then((j) => setLogoId(j.logoId)).catch(() => setNotice(W.notSaved));
      } catch {
        setError(W.unreadable);
      }
    };
    reader.onerror = () => setError(W.unreadable);
    reader.readAsDataURL(file);
  }, [note, post]);

  const setChips = useCallback((f: (cs: Chip[]) => Chip[]) => setChipsState(f), []);
  const setNote = useCallback((v: string) => setNoteState(v), []);

  const addHex = useCallback((raw: string, source: PickedColor['source']) => {
    const v = raw.trim();
    if (!HEX.test(v)) return false;
    const hex = (v.startsWith('#') ? v : `#${v}`).toUpperCase();
    setChipsState((cs) => (cs.some((c) => c.hex === hex) ? cs : [...cs, { hex, share: null, source, background: false, on: true }]));
    return true;
  }, []);

  const pickAt = useCallback((fx: number, fy: number) => {
    const c = pickCanvas.current;
    if (!c) return;
    const d = c.getContext('2d')!.getImageData(Math.floor(fx * c.width), Math.floor(fy * c.height), 1, 1).data;
    if (d[3] < 128) return;
    addHex(rgbToHex([d[0], d[1], d[2]]), 'picked');
  }, [addHex]);

  const generate = useCallback(async (templateId: string, savedName: string | null) => {
    if (!send || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    // The first batch for a logo builds its first palette straight on its colours. The route knows
    // for sure (it reads the saved history); this is its fallback.
    const firstFromLogo = !batches.some((b) => b.logoId && b.logoId === logoId);
    // Regenerates differ from everything already shown, and never reuse a name (D2).
    const avoid = batches.flatMap((b) => b.options.flatMap((o) => [o.palette.accent, o.palette.bgSoft])).slice(-48);
    const takenNames = [...batches.flatMap((b) => b.options.map((o) => o.name)), ...(savedName ? [savedName] : [])].slice(-60);
    try {
      const res = await fetch('/api/build/palette/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          session,
          templateId,
          image: { mediaType: 'image/png', data: send },
          colors: chips.filter((c) => c.on).map(({ hex, share, source }) => ({ hex, share, source })),
          note,
          avoid,
          takenNames,
          firstFromLogo,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(json.options)) throw new Error(json.error || `The palette request failed (${res.status}).`);
      const saved = json.batch as StoredBatch | null;
      if (!saved) setNotice(W.notSaved);
      setBatches((bs) => {
        const batch: StoredBatch = saved ?? {
          n: (bs[bs.length - 1]?.n ?? 0) + 1,
          at: new Date().toISOString(),
          templateId,
          logoId,
          note,
          options: json.options as PaletteOption[],
        };
        return [...bs, batch].slice(-MAX_BATCHES);
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [send, busy, batches, logoId, slug, session, chips, note]);

  /** "Use these colors": remember the pick, by name and source, for this client. */
  const savePick = useCallback((name: string, source: PresetPalette, templateId: string) => {
    setPick({ name, source, templateId, at: new Date().toISOString() });
    post({ pick: { name, source, templateId } }).catch(() => setNotice(W.notSaved));
  }, [post]);

  return {
    preview, chips, setChips, note, setNote, batches, pick, loaded, busy, error, notice, applied, setApplied,
    load, addHex, pickAt, generate, savePick,
  };
}

const same = (a: Swatch, b: PresetPalette) => PALETTE_SLOTS.every((s) => (a[s] ?? '').toString().toLowerCase() === b[s].toLowerCase());
const meta = (c: Chip) => (c.background ? (c.on ? W.backgroundOn : W.background) : c.source === 'hand' ? W.byHand : c.source === 'picked' ? W.picked : '');
const templateName = (id: string) => paletteRolesFor(id)?.name ?? id;

export default function FromLogo({
  state: s, templateId, brand, thumb, currentPalette, savedName, onApply,
}: {
  state: FromLogoState;
  templateId: string;
  brand: Brand;
  thumb: ReactNode;
  currentPalette: Swatch;
  /** The name of the generated palette the site wears now, if any: never offered again. */
  savedName: string | null;
  /**
   * Only ever called from "Use these colors": a generated palette is never applied by itself (D2).
   * `palette` is the palette worn on this template; `source` is it as generated, for `sourceTemplate`.
   */
  onApply: (palette: PresetPalette, name: string, source: PresetPalette, sourceTemplate: string) => void;
}) {
  const roles = paletteRolesFor(templateId);
  const [picking, setPicking] = useState(false);
  const [hexIn, setHexIn] = useState('');
  const [hexBad, setHexBad] = useState(false);
  // The Batches window: all palettes from all batches, in place of the latest-batch list.
  const [showBatches, setShowBatches] = useState(false);
  // Every palette of every batch, worn on the template in view (wear.ts), worked out once per change.
  const worn = useMemo(() => {
    const m = new Map<string, WornPalette | null>();
    for (const b of s.batches) b.options.forEach((o, i) => m.set(`${b.n}:${i}`, wearOn(o.palette, templateId)));
    return m;
  }, [s.batches, templateId]);
  if (!roles) return null;
  const used = s.chips.filter((c) => c.on).length;
  const latest = s.batches[s.batches.length - 1] ?? null;
  const total = s.batches.reduce((n, b) => n + b.options.length, 0);
  const apply = (b: StoredBatch, o: PaletteOption, w: WornPalette) => { onApply(w.palette, o.name, o.palette, b.templateId); s.setApplied(o.name); };

  return (
    <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
      {/* ── Inputs ── */}
      <div className="grid gap-4 lg:sticky lg:top-0">
        <div className="grid gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em] text-fg2">
            {W.imageLabel}<span className="ml-auto text-xs font-medium normal-case tracking-normal text-fg3">{W.imageHint}</span>
          </div>
          <div className={`relative overflow-hidden rounded-[10px] border border-rule bg-white ${picking ? 'cursor-crosshair' : ''}`}>
            {s.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.preview}
                alt=""
                className="block max-h-[200px] w-full object-contain"
                onClick={(e) => {
                  if (!picking) return;
                  const img = e.currentTarget;
                  const r = img.getBoundingClientRect();
                  // object-contain: map the click into the drawn image, not the box.
                  const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
                  const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
                  const fx = (e.clientX - r.left - (r.width - dw) / 2) / dw;
                  const fy = (e.clientY - r.top - (r.height - dh) / 2) / dh;
                  if (fx >= 0 && fx < 1 && fy >= 0 && fy < 1) s.pickAt(fx, fy);
                }}
              />
            ) : (
              <label className="grid h-[140px] cursor-pointer place-items-center text-sm font-semibold text-fg2 hover:bg-surface">
                {W.choose}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) s.load(f); e.target.value = ''; }} />
              </label>
            )}
            {picking && <span className="absolute bottom-2 left-2 rounded-md bg-fg px-2 py-0.5 text-[11.5px] font-semibold text-bg">{W.pickHint}</span>}
          </div>
          {s.preview && (
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-xs relative cursor-pointer">
                {W.replace}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) { setPicking(false); s.load(f); } e.target.value = ''; }} />
              </label>
              <button type="button" className="btn btn-xs" aria-pressed={picking} onClick={() => setPicking((p) => !p)}>
                {picking ? W.pickDone : W.pick}
              </button>
            </div>
          )}
        </div>

        {s.preview && (
          <div className="grid gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em] text-fg2">
              {W.colorsLabel}<span className="ml-auto text-xs font-medium normal-case tracking-normal text-fg3">{W.colorsHint}</span>
            </div>
            <div className="grid gap-1.5">
              {s.chips.map((c, i) => (
                <div
                  key={c.hex}
                  className={`grid grid-cols-[26px_minmax(0,1fr)_auto_auto] items-center gap-2.5 rounded-lg border px-1.5 py-1 ${c.on ? 'border-rule bg-panel' : 'border-dashed border-rule'} ${c.background ? 'cursor-pointer' : ''}`}
                  onClick={c.background ? () => s.setChips((cs) => cs.map((x, j) => (j === i ? { ...x, on: !x.on } : x))) : undefined}
                >
                  <span className={`block h-[26px] w-[26px] rounded-md ${c.on ? '' : 'opacity-50'}`} style={{ backgroundColor: c.hex, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.14)' }} />
                  <span className="min-w-0">
                    <span className={`font-mono text-[12.5px] ${c.on ? '' : 'opacity-50'}`}>{c.hex}</span>
                    {meta(c) && <span className="block text-[11.5px] text-fg3">{meta(c)}</span>}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-fg2">{c.share != null ? `${Math.round(c.share * 100)}%` : ''}</span>
                  <button
                    type="button"
                    aria-label={W.remove(c.hex)}
                    className="grid h-6 w-6 place-items-center rounded text-fg3 hover:bg-surface hover:text-fg"
                    onClick={(e) => { e.stopPropagation(); s.setChips((cs) => cs.filter((_, j) => j !== i)); }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <form
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-1.5"
              onSubmit={(e) => { e.preventDefault(); if (s.addHex(hexIn, 'hand')) { setHexIn(''); setHexBad(false); } else setHexBad(true); }}
            >
              <input
                id="from-logo-hex"
                className="input font-mono"
                placeholder="#1C3D5E"
                maxLength={7}
                aria-label={W.addLabel}
                aria-invalid={hexBad || undefined}
                value={hexIn}
                onChange={(e) => { setHexIn(e.target.value); setHexBad(false); }}
              />
              <button type="submit" className="btn btn-sm">{W.add}</button>
              <input
                id="from-logo-color"
                type="color"
                aria-label={W.chooseLabel}
                className="h-[34px] w-[38px] cursor-pointer rounded-md border border-rule bg-panel p-0.5"
                onChange={(e) => s.addHex(e.target.value, 'hand')}
              />
            </form>
          </div>
        )}

        {s.preview && (
          <div className="grid gap-2">
            <label htmlFor="from-logo-note" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.04em] text-fg2">
              {W.noteLabel}<span className="ml-auto text-xs font-medium normal-case tracking-normal text-fg3">{W.noteHint}</span>
            </label>
            <textarea
              id="from-logo-note"
              className="input min-h-[78px] py-2 leading-snug"
              maxLength={NOTE_MAX}
              value={s.note}
              onChange={(e) => s.setNote(e.target.value)}
            />
            <p className="text-[11.5px] leading-snug text-fg3">{W.noteHelp}</p>
            <span className="justify-self-end font-mono text-[11.5px] text-fg3">{s.note.length}/{NOTE_MAX}</span>
          </div>
        )}

        {s.preview && (
          <div className="grid gap-1.5">
            <button type="button" className="btn btn-accent w-full" disabled={used === 0 || s.busy} onClick={() => s.generate(templateId, savedName)}>
              {W.generate(used)}
            </button>
            <p className="text-center text-xs text-fg3">{W.cost}</p>
          </div>
        )}
        {s.error && <p role="alert" className="rounded-lg border border-[var(--danger)] px-3 py-2 text-sm text-[var(--danger)]">{s.error}</p>}
        {s.notice && <p className="rounded-lg border border-rule px-3 py-2 text-xs text-fg2">{s.notice}</p>}
      </div>

      {/* ── Options ── */}
      <div className="min-w-0" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <h3 className="text-[15px] font-bold">{showBatches ? W.allBatches(total) : W.title(roles.name)}</h3>
          {!showBatches && latest && (
            <span className="text-[12.5px] text-fg3">
              {latest.templateId === templateId ? W.batch(latest.n) : W.batchMadeFor(latest.n, templateName(latest.templateId))}
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {s.batches.length > 0 && (
              <button type="button" className="btn btn-xs" aria-pressed={showBatches} onClick={() => setShowBatches((v) => !v)}>
                {showBatches ? W.backToLatest : W.batches(s.batches.length)}
              </button>
            )}
            {latest && !showBatches && (
              <button type="button" className="btn btn-xs" disabled={s.busy || used === 0 || !s.preview} onClick={() => s.generate(templateId, savedName)}>
                {W.regenerate}
              </button>
            )}
          </div>
        </div>

        {showBatches ? (
          <div className="grid gap-4">
            {/* Newest first: the history grows with every batch, on every template. */}
            {[...s.batches].reverse().map((b) => (
              <div key={b.n} className="grid gap-2" data-batch={b.n}>
                <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-fg3">{W.batchFor(b.n, templateName(b.templateId))}</p>
                <div className="grid gap-2">
                  {b.options.map((o, i) => {
                    const w = worn.get(`${b.n}:${i}`);
                    const usable = !!w?.ok;
                    const on = !!w && same(currentPalette, w.palette);
                    return (
                      <div key={`${b.n}-${o.name}`} data-batch-option={o.name}
                        className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg border px-3 py-2 ${on ? 'border-accent ring-1 ring-accent' : 'border-rule'}`}>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Dots palette={w?.palette ?? o.palette} size={15} />
                          <span className="truncate text-[13.5px] font-bold">{o.name}</span>
                          {!usable && <span className="shrink-0 text-[11px] text-fg3">{W.notHere}</span>}
                        </div>
                        <button type="button" className={`btn btn-xs ${on ? '' : 'btn-accent'}`} aria-pressed={on} disabled={!usable}
                          onClick={() => { if (w?.ok) apply(b, o, w); }}>
                          {on ? W.onSite : W.use}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : s.busy ? (
          <div className="grid gap-3.5">
            <p className="flex items-center gap-2 text-sm text-fg2">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rule border-t-accent motion-reduce:animate-none" aria-hidden="true" />
              {W.sending(used)}
            </p>
            {[0, 1, 2].map((i) => <div key={i} className="h-[170px] animate-pulse rounded-xl border border-rule bg-surface motion-reduce:animate-none" />)}
          </div>
        ) : !latest ? (
          <p className="rounded-xl border border-dashed border-rule px-4 py-10 text-center text-sm text-fg3">{W.empty}</p>
        ) : (
          <div className="grid gap-3.5">
            {latest.options.length < 3 && <p className="text-sm text-fg2">{W.short(latest.options.length)}</p>}
            {latest.options.map((o, i) => {
              const w = worn.get(`${latest.n}:${i}`);
              const usable = !!w?.ok;
              const palette = w?.palette ?? o.palette;
              const pairs = w?.pairs ?? o.pairs;
              const here = latest.templateId === templateId;
              // On its own template: what fixing the answer took. Elsewhere: what this template took.
              const fixes = here ? o.fixes : (w?.fixes ?? []);
              const on = !!w && same(currentPalette, w.palette);
              const passN = pairs.filter((x) => x.pass).length;
              const from = [...new Set(Object.values(o.sources).filter((v): v is string => !!v && /^#[0-9A-Fa-f]{6}$/.test(v)).map((v) => v.toUpperCase()))];
              return (
                <article
                  key={`${latest.n}-${o.name}`}
                  data-option={o.name}
                  className={`grid overflow-hidden rounded-xl border bg-surface xl:grid-cols-[250px_minmax(0,1fr)] ${on ? 'border-accent ring-2 ring-accent' : 'border-rule'}`}
                >
                  <span className="border-b border-rule xl:border-b-0 xl:border-r">
                    <Thumb brand={brand} palette={palette}>{thumb}</Thumb>
                  </span>
                  <div className="grid min-w-0 content-start gap-2.5 px-3.5 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-[15.5px] font-extrabold">{o.name}</h4>
                      {usable && <span className="rounded-full bg-[rgba(47,122,75,.12)] px-2 py-0.5 text-[11.5px] font-bold text-[var(--ok)]">{W.pass(passN, pairs.length)}</span>}
                      {fixes.length > 0 && <span className="rounded-full bg-[rgba(200,132,42,.14)] px-2 py-0.5 text-[11.5px] font-bold text-fg2">{W.adjusted(fixes.length)}</span>}
                    </div>
                    {o.why && <p className="text-[13px] text-fg2">{o.why}</p>}
                    <div className="grid grid-cols-8 gap-1">
                      {PALETTE_SLOTS.map((slot) => (
                        <div key={slot} className={`grid min-w-0 gap-1 ${roles.accent2 === 'unused' && slot === 'accent2' ? 'opacity-40' : ''}`}>
                          <span className="block h-[22px] rounded-[5px]" style={{ backgroundColor: palette[slot], boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.14)' }} title={`${slot} ${palette[slot]}`} />
                          <span className="text-[10px] leading-tight text-fg3 [overflow-wrap:anywhere]">{roles.slots[slot].label}</span>
                        </div>
                      ))}
                    </div>
                    {fixes.map((f) => (
                      <p key={f.slot} className="rounded-lg border border-[rgba(200,132,42,.3)] bg-[rgba(200,132,42,.08)] px-2.5 py-1.5 text-[12.5px] text-fg2">
                        <b>{here ? W.fixedLead : W.adjustedHere}</b>{' '}
                        {W.fixed(roles.slots[f.slot].label, f.from, f.to, f.pair, f.before.toFixed(2), f.after.toFixed(2))}
                      </p>
                    ))}
                    {!usable && <p className="text-[12.5px] text-fg2">{W.notHere}</p>}
                    <details>
                      <summary className="cursor-pointer text-[12.5px] font-semibold text-fg2">{W.pairs}</summary>
                      <div className="mt-1.5 overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <tbody>
                            {pairs.map((x, j) => (
                              <tr key={j} className="border-t border-rule">
                                <td className="px-1.5 py-1">{x.label}</td>
                                <td className="px-1.5 py-1"><span className="inline-block rounded px-1 text-[10px] font-bold" style={{ background: x.bg, color: x.fg }}>Aa</span></td>
                                <td className="px-1.5 py-1 text-right font-mono tabular-nums">{x.ratio.toFixed(2)}</td>
                                <td className="px-1.5 py-1 text-right font-mono tabular-nums">≥ {x.min}</td>
                                <td className={`px-1.5 py-1 font-bold ${x.pass ? 'text-[var(--ok)]' : 'text-[var(--danger)]'}`}>{x.pass ? W.pairPass : W.pairFail}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        className={`btn btn-sm ${on ? '' : 'btn-accent'}`}
                        aria-pressed={on}
                        disabled={!usable}
                        onClick={() => { if (w?.ok) apply(latest, o, w); }}
                      >
                        {on ? W.onSite : W.use}
                      </button>
                      {from.length > 0 && <span className="text-xs text-fg3">{W.from} <span className="font-mono">{from.join(', ')}</span></span>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
