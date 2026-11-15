import ClientLeadCards from '@/components/leads/ClientLeadCards';

/**
 * Client Lead Cards: the lead cards of businesses that became clients, 24 hours after the close
 * wizard converted them. The client itself lives in Clients; this keeps how they came to us.
 */
export const dynamic = 'force-dynamic';

export default function ClientLeadCardsPage() {
  return <ClientLeadCards />;
}
