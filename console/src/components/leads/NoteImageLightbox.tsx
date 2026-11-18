'use client';
// An image in a lead's Notes, full screen (Xander, 2026-11-18): the image alone, scaled to fit the
// whole viewport with no window or frame around it, on a dark backdrop. A floating X at the top
// right closes it, and so do Esc and a click on the backdrop beside the picture. The focus goes to the X while it's
// open and back to the image in the note when it closes (NotesEditor). Under reduced motion it
// appears and goes at once.
//
// Only the lead's own file images open here: NotesEditor checks noteImageAllowed before it asks.

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { X } from '@phosphor-icons/react';
import { NOTES_UI } from '@/lib/notesCopy';

/**
 * Whether a point is on the picture itself, not the bands `object-contain` leaves beside it: the
 * picture is the image's own proportions, scaled to fit the element and centred in it.
 */
export function onPicture(img: HTMLImageElement, x: number, y: number): boolean {
  const box = img.getBoundingClientRect();
  if (!img.naturalWidth || !img.naturalHeight) return false;
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const left = box.left + (box.width - w) / 2;
  const top = box.top + (box.height - h) / 2;
  return x >= left && x <= left + w && y >= top && y <= top + h;
}

export default function NoteImageLightbox({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const reduce = Boolean(useReducedMotion());
  const closeBtn = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    closeBtn.current?.focus({ preventScroll: true });
    // Esc closes the preview alone: the lead card and the sales tool also close on Esc, so the key
    // stops here, before their listeners (window, capture phase, runs first).
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeRef.current();
      } else if (e.key === 'Tab') {
        // One control in here: the focus stays on it.
        e.preventDefault();
        closeBtn.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const fade = { duration: reduce ? 0 : 0.16 };
  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={alt || NOTES_UI.imagePreview}
      data-note-lightbox=""
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1, transition: fade }}
      // Rendered in a portal, but React still bubbles its events to the note: they stop here.
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[200]"
      style={{ background: 'rgba(8,8,10,0.92)' }}
    >
      {/* The image fills the viewport, scaled to fit (up or down) with its proportions kept. Its
          element covers the whole screen, so the bands beside the picture are backdrop: a click
          there closes, a click on the picture itself doesn't (onPictureClick). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <motion.img
        src={src}
        alt={alt}
        initial={reduce ? false : { opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1, transition: fade }}
        onClick={(e) => {
          if (!onPicture(e.currentTarget, e.clientX, e.clientY)) closeRef.current();
        }}
        className="absolute inset-0 block h-full w-full object-contain"
      />
      <button
        ref={closeBtn}
        type="button"
        aria-label={NOTES_UI.closeImage}
        onClick={() => closeRef.current()}
        className="absolute grid h-11 w-11 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white"
        style={{
          top: 'max(16px, env(safe-area-inset-top, 0px))',
          right: 'max(16px, env(safe-area-inset-right, 0px))',
          background: 'rgba(255,255,255,0.14)',
          color: '#fff',
          boxShadow: '0 8px 24px -10px rgba(0,0,0,0.6)',
        }}
      >
        <X size={20} weight="bold" />
      </button>
    </motion.div>,
    document.body,
  );
}
