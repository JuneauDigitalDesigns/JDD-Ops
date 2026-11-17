'use client';

/**
 * The Unsplash credit on the preview's hero photo (Xander, 2026-11-18): a tiny "i" in the photo's
 * corner, so nothing distracts on a screen-shared call. Hover, keyboard focus or a tap shows
 * "Photo by {name} on Unsplash", both linked with Unsplash's UTM parameters (lib/stockPhotos.ts).
 *
 * Drawn inside the site's frame, over the photo, but outside the site's wrapper: that wrapper
 * cancels every link click for the preview's own routing, and these two links must open.
 * Styled inline: it sits on a photo, not on the console's surfaces.
 */
import { useId } from 'react';
import type { LeadStockPhoto } from '@/lib/leadTypes';
import { CREDIT_ICON, STOCK_CREDIT, creditLinks } from '@/lib/stockPhotos';

export default function PhotoCreditIcon({
  photo,
  left,
  top,
  open,
  onOpenChange,
}: {
  photo: LeadStockPhoto;
  left: number;
  top: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const id = useId();
  const links = creditLinks(photo);
  const link = { color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 } as const;
  return (
    <div
      data-lp-photo-credit=""
      style={{ position: 'absolute', left, top, width: CREDIT_ICON.size, height: CREDIT_ICON.size }}
      onMouseEnter={() => onOpenChange(true)}
      onMouseLeave={() => onOpenChange(false)}
      onFocus={() => onOpenChange(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onOpenChange(false);
      }}
    >
      <button
        type="button"
        aria-label={STOCK_CREDIT.label}
        aria-expanded={open}
        aria-controls={id}
        // Opens only: a mouse click comes after the hover that opened it, and a tap after its focus.
        onClick={() => onOpenChange(true)}
        style={{
          display: 'grid',
          placeItems: 'center',
          width: CREDIT_ICON.size,
          height: CREDIT_ICON.size,
          padding: 0,
          borderRadius: 9999,
          border: '1px solid rgba(255,255,255,0.55)',
          background: 'rgba(15,15,15,0.42)',
          color: '#fff',
          font: 'italic 700 13px/1 Georgia, "Times New Roman", serif',
          cursor: 'pointer',
          opacity: open ? 1 : 0.8,
        }}
      >
        i
      </button>
      {/* Above the icon, flush left. The padding, not a margin, bridges the gap, so the pointer
          can travel from the icon to the links without the credit closing. */}
      <div id={id} hidden={!open} style={{ position: 'absolute', left: 0, bottom: '100%', paddingBottom: 6 }}>
        <p
          style={{
            margin: 0,
            padding: '6px 9px',
            borderRadius: 8,
            background: 'rgba(15,15,15,0.86)',
            color: '#fff',
            font: '500 11.5px/1.35 system-ui, -apple-system, "Segoe UI", sans-serif',
            // One line, unless a long name would run off a phone's screen: then it wraps.
            width: 'max-content',
            maxWidth: 'calc(100vw - 32px)',
          }}
        >
          {STOCK_CREDIT.before}{' '}
          <a href={links.photographer} target="_blank" rel="noopener noreferrer" style={link}>
            {photo.photographer}
          </a>{' '}
          {STOCK_CREDIT.middle}{' '}
          <a href={links.unsplash} target="_blank" rel="noopener noreferrer" style={link}>
            {STOCK_CREDIT.site}
          </a>
        </p>
      </div>
    </div>
  );
}
