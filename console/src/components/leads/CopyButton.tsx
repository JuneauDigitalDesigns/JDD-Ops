'use client';
// The lead card's copy button (2026-11-18): the phone's copy affordance, made one component so every
// copy on the card looks and behaves the same. A small bordered icon that turns into "Copied" for a
// moment. Its own button, beside a value, so clicking the value still edits it. It keeps its click to
// itself (a copy inside a chip that does something else on click does nothing else). What it copies
// is lib/leadCopy.ts's; nothing is recorded in the lead's activity.

import { useState } from 'react';
import { Copy } from '@phosphor-icons/react';
import { CARD } from '@/lib/lead-sales-ui-copy';

export default function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked */ }
  }
  return (
    <button
      type="button"
      data-copy=""
      onClick={copy}
      onPointerDown={(e) => e.stopPropagation()}
      title={label}
      aria-label={label}
      className="flex shrink-0 items-center gap-1 rounded-[5px] border border-rule px-1 py-px text-[10.5px] text-fg3 hover:text-fg"
    >
      {copied ? CARD.copied : <Copy size={11} />}
    </button>
  );
}
