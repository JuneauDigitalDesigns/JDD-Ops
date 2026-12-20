'use client';
// The Fonts side tab and drawer (Xander, 2026-12-20: "any template could technically use any font
// ... in the build studio for each client, we can just surface a way to choose any of these fonts,
// which gets applied to each template properly"). It sits under the Colors tab in the Studio's live
// preview and works the same way: each card is a scaled render of the top of the page in that
// pairing, so the drawer compares fonts by showing them, and a pick restyles the site behind it as
// one undoable step and keeps the drawer open. Every pairing is offered on every template; applying
// another template keeps the pick (vertical-templates.tsx typographyAfterTemplate).
//
// A site whose font matches no pairing (a retired one, such as Oswald over Inter) gets a "Current
// font" card instead of being silently reassigned the moment someone opens the drawer.
import { useEffect, useRef, type ReactNode } from 'react';
import { X, Check } from '@phosphor-icons/react';
import type { Brand } from '@/data/site';
import { FONT_PAIRINGS, typographyFor } from '@/lib/fonts';
import { FONTS } from '@/lib/fonts-copy';
import PreviewFrame from '@/app/c/[slug]/build/PreviewFrame';

export type FontsDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The pairing the site wears now (lib/fonts.ts pairingIdOf), or null when it matches none. */
  selectedId: string | null;
  /** Base brand and the page's opening nodes, rendered in each card in that card's pairing. */
  brand: Brand;
  thumb: ReactNode;
  onPick: (id: string) => void;
  /** z-index of the tab; the scrim and drawer stack above it. */
  zIndex?: number;
};

/** A scaled render of the top of the page in one font. */
function FontThumb({ brand, typography, children }: { brand: Brand; typography: Brand['typography']; children: ReactNode }) {
  return (
    <span className="pointer-events-none relative block h-full min-h-[84px] w-full overflow-hidden bg-bg md:h-auto md:min-h-0 md:aspect-[16/10]">
      <PreviewFrame brand={{ ...brand, typography } as Brand} mode="scaled" virtualWidth={1280}>
        {children}
      </PreviewFrame>
    </span>
  );
}

export default function FontsDrawer({ open, onOpenChange, selectedId, brand, thumb, onPick, zIndex = 30 }: FontsDrawerProps) {
  const tabRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(open);

  // Focus moves into the drawer when it opens and back to the tab when it closes.
  useEffect(() => {
    if (open) closeRef.current?.focus();
    else if (wasOpen.current) tabRef.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <>
      {!open && (
        <button
          ref={tabRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-expanded={false}
          data-fonts-tab=""
          // Under the Colors tab, which is centred on the right edge (ColorsDrawer).
          className="absolute right-0 top-[calc(50%+72px)] flex flex-col items-center gap-2 rounded-l-[10px] bg-fg px-2 pb-3 pt-3.5 text-bg shadow-floating transition-[padding] hover:pr-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          style={{ zIndex }}
        >
          <span className="text-[15px] font-bold leading-none" aria-hidden="true" style={{ fontFamily: brand.typography.fontHeading }}>Aa</span>
          <span className="text-xs font-semibold uppercase tracking-[0.06em] [writing-mode:vertical-rl] rotate-180">{FONTS.tab}</span>
        </button>
      )}

      {open && (
        <>
          <div
            className="absolute inset-0 bg-[rgba(20,18,12,0.32)]"
            style={{ zIndex: zIndex + 1 }}
            onClick={() => onOpenChange(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={FONTS.heading}
            data-fonts-drawer=""
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.stopPropagation(); onOpenChange(false); }
            }}
            className="absolute bottom-0 right-0 top-0 flex w-full flex-col border-l border-rule bg-panel text-fg shadow-overlay md:w-[72%]"
            style={{ zIndex: zIndex + 2 }}
          >
            <div className="flex items-start gap-3 border-b border-rule px-4 pb-3.5 pt-4 md:px-[22px] md:pt-[18px]">
              <h2 className="font-display text-2xl font-bold uppercase leading-none tracking-[0.02em] text-fg">{FONTS.heading}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={FONTS.close}
                className="ml-auto rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg"
              >
                <X size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5 md:px-[22px] md:py-[18px]">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
                {selectedId === null && (
                  <div
                    aria-current="true"
                    className="relative grid grid-cols-[132px_minmax(0,1fr)] overflow-hidden rounded-xl border border-accent bg-surface text-left ring-2 ring-accent md:grid-cols-1"
                  >
                    <span className="border-r border-rule md:border-b md:border-r-0">
                      <FontThumb brand={brand} typography={brand.typography}>{thumb}</FontThumb>
                    </span>
                    <span className="flex min-w-0 items-center px-3 py-2.5">
                      <span className="truncate text-[14.5px] font-bold">{FONTS.current}</span>
                    </span>
                    <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-[var(--accent-ink)]"><Check size={14} weight="bold" /></span>
                  </div>
                )}
                {FONT_PAIRINGS.map((p) => {
                  const selected = p.id === selectedId;
                  const typography = { ...brand.typography, ...typographyFor(p.id) };
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onPick(p.id)}
                      data-pairing={p.id}
                      className={[
                        'relative grid grid-cols-[132px_minmax(0,1fr)] overflow-hidden rounded-xl border bg-surface text-left transition-colors md:grid-cols-1',
                        selected ? 'border-accent ring-2 ring-accent' : 'border-rule hover:border-accent/60',
                      ].join(' ')}
                    >
                      <span className="border-r border-rule md:border-b md:border-r-0">
                        <FontThumb brand={brand} typography={typography}>{thumb}</FontThumb>
                      </span>
                      <span className="flex min-w-0 items-center px-3 py-2.5">
                        {/* The name in its own heading face, so the list reads as the fonts themselves. */}
                        <span className="truncate text-[17px] leading-tight" style={{ fontFamily: typography.fontHeading, fontWeight: typography.headingWeight }}>{p.label}</span>
                      </span>
                      {selected && (
                        <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-accent text-[var(--accent-ink)]"><Check size={14} weight="bold" /></span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
