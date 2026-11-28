import ColdEmailsPage from '@/components/coldEmail/ColdEmailsPage';

/**
 * Cold emails (2026-11-28): the templates, the sender setup, the opt-out list and every email sent.
 * Sending itself happens on a lead card's Email tab, one lead at a time.
 */
export const dynamic = 'force-dynamic';

export default function ColdEmails() {
  return <ColdEmailsPage />;
}
