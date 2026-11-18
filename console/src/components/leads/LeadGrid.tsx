'use client';
// Live Leads' Grid view (Xander, 2026-11-18): the board's own small cards, evenly spaced, as many
// across as the width holds, newest first. Nothing drags here; a card opens its lead on a click, or
// on Enter or Space. The filters are the board's (lib/leadFilters.ts); with none, every lead shows.

import type { QueuedLead } from '@/lib/leadTypes';
import { isUnseen } from '@/lib/lead-meta';
import { LeadFace, type FaceExtras } from './LeadCard';

export default function LeadGrid({
  leads, onOpen, extrasFor, lastSeenAt = null,
}: {
  leads: QueuedLead[];
  onOpen: (id: string) => void;
  extrasFor: (lead: QueuedLead) => FaceExtras;
  lastSeenAt?: number | null;
}) {
  const newestFirst = [...leads].sort((a, b) => (b.receivedAt ?? 0) - (a.receivedAt ?? 0));
  return (
    <div data-lead-grid="" className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5 pb-6 pt-0.5">
      {newestFirst.map((lead) => (
        <div
          key={lead.id}
          data-grid-card={lead.id}
          role="button"
          tabIndex={0}
          aria-label={lead.businessName}
          onClick={() => onOpen(lead.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpen(lead.id);
            }
          }}
          className="cursor-pointer rounded-[12px] outline-none transition-transform duration-150 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[var(--accent)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        >
          <LeadFace lead={lead} extras={{ ...extrasFor(lead), unseen: isUnseen(lead, lastSeenAt) }} />
        </div>
      ))}
    </div>
  );
}
