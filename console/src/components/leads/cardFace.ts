/**
 * What a lead's card shows on the board and in Client Lead Cards (board mockup v4): its trade
 * chips, main town, the Maine / Utah / California flag, and its last activity. One reading for
 * every place a card is drawn, so the board, the phone list and Client Lead Cards can't disagree.
 *
 * CLIENT-SAFE.
 */
import { leadFacts, leadRestrictedState, restrictedStateIn, type RestrictedState } from '@/lib/leadFacts';
import { chipsFor, verticalLabel } from '@/lib/lead-preview';
import { restrictedBanner } from '@/lib/lead-sales-ui-copy';
import type { QueuedLead } from '@/lib/leadTypes';

export interface LeadFaceFacts {
  trades: { label: string; custom: boolean }[];
  town: string | null;
  flag: { state: RestrictedState; title: string } | null;
  lastActivity: { text: string; at: number };
}

export function leadFaceFacts(lead: QueuedLead): LeadFaceFacts {
  const trades = chipsFor(lead).map((t) =>
    t.kind === 'vertical' ? { label: verticalLabel(t.id), custom: false } : { label: t.label, custom: true },
  );
  const main = leadFacts(lead).facts.mainTown?.value?.trim() || null;

  // The same banner the lead card shows (S33 / S34), as the flag's tooltip.
  const fromMain = restrictedStateIn(main ?? '');
  const any = fromMain ?? leadRestrictedState(lead);
  const flag = any ? { state: any, title: restrictedBanner(any, fromMain ? 'mainTown' : 'scan') } : null;

  const last = lead.activity[lead.activity.length - 1];
  return {
    trades,
    town: main,
    flag,
    lastActivity: last ? { text: last.text, at: last.at } : { text: '', at: lead.updatedAt ?? lead.receivedAt },
  };
}
