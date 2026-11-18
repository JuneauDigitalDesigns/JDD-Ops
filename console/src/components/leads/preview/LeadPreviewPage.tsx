'use client';
// The lead's site preview, filling its own tab (/leads/live/{slug}, 2026-11-18). It is the same
// LeadSitePreview the sales tool used to lay over the card, with the lead loaded by the route. The
// Colors drawer's pick is saved on the lead exactly as before (PATCH /api/leads), and closing the
// preview closes the tab, or goes back to Live Leads where a tab can't close itself.

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import type { QueuedLead } from '@/lib/leadTypes';
import { needsStockPhoto } from '@/lib/stockPhotos';

/** The preview pulls in the whole template catalog, so it loads in the browser only. */
const LeadSitePreview = dynamic(() => import('./LeadSitePreview'), { ssr: false });

export default function LeadPreviewPage({ lead: initial }: { lead: QueuedLead }) {
  const [lead, setLead] = useState(initial);
  const router = useRouter();

  // No photos of its own: ask the server for a stock photo of the trade, once (lib/stockPhotos.ts).
  // It searches only when the lead has no pick for today's search term; any failure leaves the
  // template's placeholders, which the preview already shows.
  useEffect(() => {
    if (!needsStockPhoto(initial)) return;
    let live = true;
    fetch('/api/leads/stock-photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: initial.id }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { lead?: QueuedLead } | null) => {
        if (live && body?.lead?.stockPhoto) setLead((cur) => ({ ...cur, stockPhoto: body.lead!.stockPhoto }));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [initial]);
  return (
    <LeadSitePreview
      lead={lead}
      onClose={() => {
        window.close();
        // A tab the browser didn't open by script won't close: go back to the board instead.
        router.push('/leads/live');
      }}
      onPickColorPreset={async (colorPreset) => {
        const before = lead;
        setLead({ ...lead, colorPreset });
        try {
          const res = await fetch('/api/leads', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: lead.id, colorPreset }),
          });
          if (!res.ok) throw new Error(String(res.status));
          const body = (await res.json()) as { lead?: QueuedLead };
          if (body.lead) setLead(body.lead);
        } catch {
          setLead(before);
        }
      }}
    />
  );
}
