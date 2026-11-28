'use client';
// The Colors drawer's swatch dots and scaled page render, shared by its Presets cards and its
// "From a logo" option cards (moved out of ColorsDrawer.tsx unchanged, 2026-11-28).
import type { ReactNode } from 'react';
import type { Brand } from '@/data/site';
import type { PresetPalette } from '@/data/palette-presets';
import PreviewFrame from '@/app/c/[slug]/build/PreviewFrame';

export type Swatch = Partial<Record<keyof PresetPalette, string | null | undefined>>;

export function Dots({ palette, size }: { palette: Swatch; size: number }) {
  const cs = [palette.accent, palette.accent2 || palette.ink, palette.ink, palette.bgSoft, palette.bg].filter(Boolean) as string[];
  return (
    <span className="flex shrink-0" aria-hidden="true">
      {cs.map((c, i) => (
        <span
          key={i}
          className="block rounded-full ring-2 ring-panel"
          style={{ width: size, height: size, marginLeft: i ? -4 : 0, backgroundColor: c, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.12)' }}
        />
      ))}
    </span>
  );
}

/** A scaled render of the page in one palette, cropped to the top of the page. */
export function Thumb({ brand, palette, children }: { brand: Brand; palette: Swatch; children: ReactNode }) {
  const b = { ...brand, palette: { ...brand.palette, ...palette } } as Brand;
  return (
    // A row on a phone (the thumbnail fills the row's height), a 16:10 card from md up.
    <span className="pointer-events-none relative block h-full min-h-[84px] w-full overflow-hidden bg-bg md:h-auto md:min-h-0 md:aspect-[16/10]">
      <PreviewFrame brand={b} mode="scaled" virtualWidth={1280}>
        {children}
      </PreviewFrame>
    </span>
  );
}
