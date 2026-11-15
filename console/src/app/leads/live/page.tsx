import LeadsView from '@/components/leads/LeadsView';

/**
 * Live Leads: the funnel as a board (New, Contacted, Scheduled, New client, with Lost as a rail),
 * and the demo-call feed behind it. Reached from the Leads chooser; "← Leads" goes back to it.
 */
export const dynamic = 'force-dynamic';

export default function LiveLeadsPage() {
  return <LeadsView />;
}
