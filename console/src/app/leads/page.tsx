import { redirect } from 'next/navigation';
import LeadsChooser from '@/components/leads/LeadsChooser';
import { getLead, leadQueueConfigured } from '@/lib/leadQueue';
import { inClientCards } from '@/lib/leadStages';

/**
 * Leads: the chooser, every time (board mockup v4; Xander 2026-11-15, "Leads always opens on the
 * chooser, never the last view"). Its two cards open Live Leads (/leads/live), the funnel, and
 * Client Lead Cards (/leads/clients), the leads that became clients.
 *
 * The one exception is a link to a lead, `/leads?open={id}` (a meeting's "View lead"): it goes
 * straight to the view that holds that lead, opened.
 *
 * Leads arrive on their own: the agency site's hero form writes one, and so does a call to the
 * demo agent. Everything at `/` starts once a `clients/{slug}` folder exists; leads are the part
 * before that.
 */
export const dynamic = 'force-dynamic';

export default async function LeadsPage({ searchParams }: { searchParams: { open?: string } }) {
  const open = typeof searchParams.open === 'string' ? searchParams.open.trim() : '';
  if (open) {
    const lead = leadQueueConfigured() ? await getLead(open).catch(() => null) : null;
    const view = lead && inClientCards(lead) ? 'clients' : 'live';
    redirect(`/leads/${view}?open=${encodeURIComponent(open)}`);
  }
  return <LeadsChooser />;
}
