'use client';
// After a drop on New client: one question and two buttons, nothing else (board mockup v4,
// Mockup D; Xander 2026-11-15). Open wizard goes to the close wizard for that lead, which opens at
// its first unfinished step. Cancel, Esc or a click outside leaves the lead where it was: nothing
// was moved by the drop, and only the wizard's conversion makes a New client.

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { BOARD } from '@/lib/lead-board-copy';

export default function CloseDialog({ id, business, onCancel }: { id: string; business: string; onCancel: () => void }) {
  const router = useRouter();
  const openRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    openRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center px-4"
      style={{ background: 'rgba(20,18,12,0.42)' }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-dialog-title"
        className="flex w-full max-w-[340px] flex-col gap-3 rounded-[14px] border border-rule p-[18px]"
        style={{ background: 'var(--panel)', boxShadow: '0 30px 60px -20px rgba(20,18,12,0.5)' }}
      >
        <h2 id="close-dialog-title" className="font-display text-[21px] font-bold leading-[1.05] text-fg">
          {BOARD.askClose(business)}
        </h2>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn btn-sm" style={{ borderColor: 'transparent' }}>
            {BOARD.cancel}
          </button>
          <button
            ref={openRef}
            type="button"
            onClick={() => router.push(`/leads/${encodeURIComponent(id)}/close`)}
            className="btn btn-sm btn-primary"
          >
            {BOARD.openWizard}
          </button>
        </div>
      </div>
    </div>
  );
}
