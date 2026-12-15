'use client';
// The Colors side tab and drawer (Xander, approved 2026-11-15; mockup "Site Color Presets",
// claude.ai/artifact/MpvbkdK7fwxE5MmCfwScpN). It lives in the Studio's live preview (PageStudio):
// `placement="absolute"` inside the preview area, the pick written to the client's palette as one
// undoable step. A trade mockup is built in that same Studio, so it gets the drawer too (Xander,
// 2026-11-28: "mockup clients ... should have access to the palette drawer as well"). The `placement`
// prop still carries 'fixed', from when the removed instant sales preview (LeadSitePreview) rendered
// this over the whole window; no caller passes 'fixed' now.
//
// The tab sits half-way down the right edge, clear of the preview's floating close (top right, just
// under the site's header). The drawer covers 72% of the width (the whole width below 768px, where the
// cards become rows) and leaves a strip of the site visible. Each card is a scaled render of the page
// in that preset, so the drawer compares presets by showing them. Picking one recolours the site behind
// and keeps the drawer open.
//
// Presets are chosen as ONE unit: there is no per-slot control here, by design (D1–D3). In the Studio a
// second tab, "From a logo" (approved 2026-11-28, FromLogo.tsx), makes three palettes from the client's
// logo; each is still applied as one unit of all eight slots, checked for this template (D3 as relaxed).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X, Check } from '@phosphor-icons/react';
import type { Brand } from '@/data/site';
import type { ColorPreset, PresetPalette } from '@/data/palette-presets';
import { COLORS, FROM_LOGO } from '@/lib/color-presets-copy';
import { paletteRolesFor } from '@/lib/palette-gen/roles';
import { Dots, Thumb, type Swatch } from './ColorThumb';
import FromLogo, { type FromLogoState } from './FromLogo';

export type ColorsDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The trade template's presets, template default first. */
  presets: ColorPreset[];
  /** The preset the site is on now, or null when its palette matches none ("Current colors"). */
  selectedId: string | null;
  /** The palette on the page now: the tab's dots, and the "Current colors" card when no preset matches. */
  currentPalette: Swatch;
  /** Show the "Current colors" card when no preset matches (Studio only, D3). */
  showCurrent?: boolean;
  /** Base brand and the page's opening nodes, rendered in each card in that card's palette. */
  brand: Brand;
  thumb: ReactNode;
  onPick: (preset: ColorPreset) => void;
  /** Shown under the cards (the sales drawer's S7 after a pick). */
  footer?: ReactNode;
  /** 'fixed' over the whole window (sales preview), 'absolute' inside a positioned parent (Studio). */
  placement: 'fixed' | 'absolute';
  /** z-index of the tab; the scrim and drawer stack above it. */
  zIndex?: number;
  /**
   * Studio only (trade mockups included): the template in use, the tab's saved state (PageStudio holds
   * it: lib/palette-gen/store.ts keeps it per client), how to apply a generated palette with its name
   * and source, and the name of the one the site wears now (shown instead of "Current colors", D2).
   */
  fromLogo?: {
    templateId: string;
    state: FromLogoState;
    onApply: (palette: PresetPalette, name: string, source: PresetPalette, sourceTemplate: string) => void;
    savedName: string | null;
  };
};

export default function ColorsDrawer({
  open, onOpenChange, presets, selectedId, currentPalette, showCurrent = false,
  brand, thumb, onPick, footer, placement, zIndex = 30, fromLogo,
}: ColorsDrawerProps) {
  const tabRef = useRef<HTMLButtonElement>(null);
  const [source, setSource] = useState<'presets' | 'logo'>('presets');
  const logoTab = !!fromLogo && !!paletteRolesFor(fromLogo.templateId);
  const onLogo = logoTab && source === 'logo';
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);

  // Focus moves into the drawer when it opens and back to the tab when it closes.
  useEffect(() => {
    if (open) closeRef.current?.focus();
    else if (wasOpen.current) tabRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  if (presets.length === 0) return null;
  const pos = placement === 'fixed' ? 'fixed' : 'absolute';
  const currentCard = showCurrent && selectedId === null;
  // After "Use these colors", say where it went; a preset picked since then clears it (selectedId).
  const foot = onLogo ? (fromLogo?.state.applied && selectedId === null ? FROM_LOGO.applied(fromLogo.state.applied) : null) : footer;

  return (
    <>
      {!open && (
        <button
          ref={tabRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-expanded={false}
          data-colors-tab=""
          className={`${pos} right-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-2 rounded-l-[10px] bg-fg px-2 pb-3 pt-3.5 text-bg shadow-floating transition-[padding] hover:pr-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
          style={{ zIndex, marginRight: placement === 'fixed' ? 'env(safe-area-inset-right, 0px)' : undefined }}
        >
          <span className="grid gap-[3px]" aria-hidden="true">
            {[currentPalette.accent, currentPalette.accent2 || currentPalette.ink, currentPalette.bg].map((c, i) => (
              <span key={i} className="block h-[9px] w-[9px] rounded-full" style={{ backgroundColor: c ?? undefined, boxShadow: '0 0 0 1px rgba(255,255,255,.35)' }} />
            ))}
          </span>
          <span className="text-xs font-semibold uppercase tracking-[0.06em] [writing-mode:vertical-rl] rotate-180">{COLORS.tab}</span>
        </button>
      )}

      {open && (
        <>
          <div
            className={`${pos} inset-0 bg-[rgba(20,18,12,0.32)]`}
            style={{ zIndex: zIndex + 1 }}
            onClick={() => onOpenChange(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={COLORS.heading}
            data-colors-drawer=""
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.stopPropagation(); onOpenChange(false); }
            }}
            className={`${pos} bottom-0 right-0 top-0 flex w-full flex-col border-l border-rule bg-panel text-fg shadow-overlay md:w-[72%]`}
            style={{ zIndex: zIndex + 2, paddingRight: placement === 'fixed' ? 'env(safe-area-inset-right, 0px)' : undefined }}
          >
            <div className="flex items-start gap-3 border-b border-rule px-4 pb-3.5 pt-4 md:px-[22px] md:pt-[18px]">
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-bold uppercase leading-none tracking-[0.02em] text-fg">{COLORS.heading}</h2>
                <p className="mt-1.5 text-sm text-fg2">{onLogo ? FROM_LOGO.line : COLORS.line}</p>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {logoTab && (
                  <div role="tablist" aria-label={FROM_LOGO.tabsLabel} className="inline-flex rounded-[9px] bg-surface2 p-[3px]">
                    {(['presets', 'logo'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={source === k}
                        onClick={() => setSource(k)}
                        className={`rounded-[7px] px-3 py-1.5 text-[13px] font-semibold ${source === k ? 'bg-panel text-fg shadow-[0_1px_2px_rgba(20,18,12,.18)]' : 'text-fg2 hover:text-fg'}`}
                      >
                        {k === 'presets' ? FROM_LOGO.tabPresets : FROM_LOGO.tabLogo}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  ref={closeRef}
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label={COLORS.close}
                  className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 md:px-[22px] md:py-[18px]">
              {onLogo && fromLogo ? (
                <FromLogo
                  state={fromLogo.state}
                  templateId={fromLogo.templateId}
                  brand={brand}
                  thumb={thumb}
                  currentPalette={currentPalette}
                  savedName={fromLogo.savedName}
                  onApply={fromLogo.onApply}
                />
              ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
                {currentCard && (
                  <div
                    aria-current="true"
                    className="relative grid grid-cols-[132px_minmax(0,1fr)] overflow-hidden rounded-xl border border-accent bg-surface text-left ring-2 ring-accent md:grid-cols-1"
                  >
                    <span className="border-r border-rule md:border-b md:border-r-0">
                      <Thumb brand={brand} palette={currentPalette}>{thumb}</Thumb>
                    </span>
                    <span className="flex min-w-0 flex-col justify-center gap-1 px-3 py-2.5">
                      <span className="flex items-center gap-2.5">
                        <span className="truncate text-[14.5px] font-bold">{fromLogo?.savedName ?? COLORS.current}</span>
                        <span className="md:ml-auto"><Dots palette={currentPalette} size={16} /></span>
                      </span>
                      <span className="text-xs text-fg3">{COLORS.currentLine}</span>
                    </span>
                    <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-[var(--accent-ink)]"><Check size={14} weight="bold" /></span>
                  </div>
                )}
                {presets.map((p, i) => {
                  const selected = p.id === selectedId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onPick(p)}
                      data-preset={p.id}
                      className={[
                        'relative grid grid-cols-[132px_minmax(0,1fr)] overflow-hidden rounded-xl border bg-surface text-left transition-colors md:grid-cols-1',
                        selected ? 'border-accent ring-2 ring-accent' : 'border-rule hover:border-accent/60',
                      ].join(' ')}
                    >
                      <span className="border-r border-rule md:border-b md:border-r-0">
                        <Thumb brand={brand} palette={p.palette}>{thumb}</Thumb>
                      </span>
                      <span className="flex min-w-0 flex-col items-start justify-center gap-1.5 px-3 py-2.5 md:flex-row md:items-center md:gap-2.5">
                        <span className="truncate text-[14.5px] font-bold">{p.name}</span>
                        <span className="md:ml-auto"><Dots palette={p.palette} size={16} /></span>
                      </span>
                      {i === 0 && (
                        <span className="absolute left-2 top-2 rounded-full bg-[rgba(20,18,12,0.78)] px-2 py-0.5 text-[11px] font-semibold tracking-[0.03em] text-[#f4ecd8]">
                          {COLORS.templateDefault}
                        </span>
                      )}
                      {selected && (
                        <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-[var(--accent-ink)]"><Check size={14} weight="bold" /></span>
                      )}
                    </button>
                  );
                })}
              </div>
              )}
            </div>

            {foot && (
              <div className="flex items-center gap-2 border-t border-rule px-4 py-3 text-sm text-fg2 md:px-[22px]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                {foot}
              </div>
            )}
          </aside>
        </>
      )}
    </>
  );
}
