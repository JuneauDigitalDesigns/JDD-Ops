/**
 * Sample tickets for screenshots and local demos, never real client data.
 *
 * Off unless the console is started with `CONSOLE_TICKET_SAMPLES=1` (ten sample tickets, the
 * mockup's own) or `CONSOLE_TICKET_SAMPLES=empty` (no tickets). While it is on, the Tickets routes
 * read and write this in-memory copy instead of KV, send no email, and the board's "last opened"
 * stamp is a fixed five hours ago, so the real stamp in KV is never moved.
 *
 * Every name, slug and address is made up (`.test` domains).
 */
import {
  applyTicketStatus,
  appendTicketMessage,
  type Ticket,
  type TicketStatus,
} from '@jdd/schema';
import {
  addSavedReply,
  applyMetaChange,
  normalizeMeta,
  removeSavedReply,
  type MetaChange,
  type SavedReply,
  type TicketConsoleMeta,
} from './ticketConsoleMeta';
import type { TicketClients } from './ticketClients';

export type SampleMode = 'tickets' | 'empty' | null;

export function sampleMode(): SampleMode {
  const v = process.env.CONSOLE_TICKET_SAMPLES;
  if (v === '1' || v === 'tickets') return 'tickets';
  if (v === 'empty') return 'empty';
  return null;
}

const H = 3_600_000;
const D = 24 * H;

const CLIENTS: [string, string, string, string][] = [
  ['example-roofing', 'Example Roofing Co', 'Growth', 'owner@example-roofing.test'],
  ['sample-plumbing', 'Sample Plumbing', 'Starter + AI Receptionist', 'office@sample-plumbing.test'],
  ['demo-electric', 'Demo Electric', 'Growth', 'demo@demo-electric.test'],
  ['test-hvac', 'Test HVAC Services', 'Starter', 'hello@test-hvac.test'],
  ['placeholder-lawn', 'Placeholder Lawn Care', 'Enterprise', 'team@placeholder-lawn.test'],
];

function seed(now: number) {
  const email = Object.fromEntries(CLIENTS.map((c) => [c[0], c[3]]));
  const m = (author: 'client' | 'operator', ago: number, text: string) => ({ author, at: now - ago, text });
  const a = (ago: number, text: string, kind = 'status') => ({ at: now - ago, kind, text });
  const t = (
    id: string,
    siteSlug: string,
    subject: string,
    category: Ticket['category'],
    status: TicketStatus,
    created: number,
    messages: Ticket['messages'],
    activity: Ticket['activity'],
  ): Ticket => ({
    id,
    createdAt: now - created,
    updatedAt: Math.max(...messages.map((x) => x.at), ...activity.map((x) => x.at)),
    accountEmail: email[siteSlug],
    siteSlug,
    status,
    subject,
    category,
    messages,
    activity: [a(created, 'Ticket opened', 'created'), ...activity],
  });

  const tickets: Ticket[] = [
    t('t1', 'sample-plumbing', 'Receptionist gave the wrong Saturday hours', 'voice_agent', 'open', 2 * H,
      [m('client', 2 * H, 'A caller this morning was told we open at 7 on Saturdays. We open at 9. Can the agent be corrected?')], []),
    t('t2', 'demo-electric', 'Add the new truck photo to the hero', 'content', 'waiting_on_client', 5 * D,
      [m('client', 5 * D, 'We got the trucks wrapped. Can the new photo go on the home page?'),
        m('operator', 4 * D, 'Happy to. Can you send the photo at full size? The one in the portal is a phone screenshot.'),
        m('client', 30 * 60_000, 'Sent it to the portal just now, full size this time.')],
      [a(4 * D, 'Status set to Waiting on client')]),
    t('t3', 'example-roofing', 'Contact form leads not showing in the inbox', 'technical', 'open', 26 * H,
      [m('client', 26 * H, 'A customer said she filled in the form yesterday but nothing is in our inbox.')], []),
    t('t4', 'test-hvac', 'Update spring tune-up pricing', 'content', 'in_progress', 2 * D,
      [m('client', 2 * D, 'Spring tune-up is now $129, was $109.'),
        m('operator', 40 * H, 'On it. Should the old price show crossed out, or just the new one?'),
        m('client', 3 * H, 'Just the new one please.')],
      [a(40 * H, 'Status set to In progress')]),
    t('t5', 'placeholder-lawn', 'Missed calls not in the call log', 'voice_agent', 'open', 3.5 * D,
      [m('client', 3.5 * D, 'Two calls on Monday afternoon are on my phone bill but not in the call log for site 2.')], []),
    t('t6', 'example-roofing', 'Invoice shows two charges this month', 'billing', 'waiting_on_client', 3 * D,
      [m('client', 3 * D, 'There are two charges on the card this month.'),
        m('operator', 2 * D, 'The second is the prorated upgrade to Growth. Does the date on it match the day you upgraded?')],
      [a(2 * D, 'Status set to Waiting on client')]),
    t('t7', 'demo-electric', 'Logo looks blurry on phones', 'technical', 'in_progress', 1.5 * D,
      [m('client', 1.5 * D, 'Our logo is fuzzy on my iPhone.'),
        m('operator', 6 * H, 'Found it: the file is small. Swapping in a sharper version today, will confirm when live.')],
      [a(6 * H, 'Status set to In progress')]),
    t('t8', 'sample-plumbing', 'Change the forwarding number', 'voice_agent', 'resolved', 4 * D,
      [m('client', 4 * D, 'Calls should ring my cell now, not the office.'),
        m('operator', 3 * D, 'Done. Calls ring the new number first, then the receptionist after 15 seconds.')],
      [a(3 * D, 'Status set to Resolved')]),
    t('t9', 'test-hvac', 'Question about adding a second site', 'other', 'closed', 12 * D,
      [m('client', 12 * D, 'What would a second location cost?'), m('operator', 11 * D, 'That is the Enterprise plan. Details sent by email.')],
      [a(9 * D, 'Status set to Closed')]),
    t('t10', 'placeholder-lawn', 'Remove the old promo banner', 'content', 'resolved', 6 * D,
      [m('client', 6 * D, 'The fall promo ended, please take it down.'), m('operator', 5 * D, 'Removed and live.')],
      [a(5 * D, 'Status set to Resolved')]),
  ];

  const metas: Record<string, TicketConsoleMeta> = {
    t2: { notes: [{ id: 'n1', at: now - 3 * D, text: 'Wrap photos are also in the shared drive under Demo Electric.' }] },
    t6: { notes: [], followUpAt: now - 2 * H },
    t7: { notes: [], followUpAt: now + 2 * D },
  };

  const saved: SavedReply[] = [
    { id: 's1', createdAt: now - 10 * D, text: 'Thanks for the note. I am looking into it now and will reply here when it is fixed.' },
    { id: 's2', createdAt: now - 9 * D, text: 'This is live now. Give the page a refresh and let me know if anything still looks off.' },
  ];

  return { tickets, metas, saved, boardSince: now - 5 * H };
}

type Store = ReturnType<typeof makeStore>;

function makeStore() {
  const now = Date.now();
  const s = seed(now);
  let tickets = sampleMode() === 'empty' ? [] : s.tickets;
  const metas = new Map(Object.entries(sampleMode() === 'empty' ? {} : s.metas));
  let saved = s.saved;
  let n = 0;
  const id = () => `sample-${Date.now()}-${n++}`;

  return {
    boardSince: s.boardSince,
    clients(): TicketClients {
      return Object.fromEntries(
        CLIENTS.map(([slug, name, planLabel]) => [
          slug,
          { siteSlug: slug, baseSlug: slug, name, planLabel, site: null, liveUrl: `https://${slug}.test` },
        ]),
      );
    },
    list: () => [...tickets].sort((a, b) => b.createdAt - a.createdAt),
    get: (tid: string) => tickets.find((t) => t.id === tid) ?? null,
    patch(tid: string, p: { status?: TicketStatus; message?: string }): Ticket | null {
      const prev = tickets.find((t) => t.id === tid);
      if (!prev) return null;
      const at = Date.now();
      let next = prev;
      if (p.status !== undefined) next = applyTicketStatus(next, p.status, at);
      if (p.message) next = appendTicketMessage(next, { author: 'operator', text: p.message }, at);
      tickets = tickets.map((t) => (t.id === tid ? next : t));
      return next;
    },
    remove(tid: string): boolean {
      const had = tickets.some((t) => t.id === tid);
      tickets = tickets.filter((t) => t.id !== tid);
      metas.delete(tid);
      return had;
    },
    metas: (ids: readonly string[]) => Object.fromEntries(ids.map((i) => [i, normalizeMeta(metas.get(i))])),
    changeMeta(tid: string, change: MetaChange, at: number) {
      const next = applyMetaChange(normalizeMeta(metas.get(tid)), change, at, id());
      metas.set(tid, next);
      return next;
    },
    deleteMeta(tid: string) {
      metas.delete(tid);
    },
    savedReplies: () => saved,
    addSavedReply(text: string, at: number) {
      saved = addSavedReply(saved, text, at, id());
      return saved;
    },
    removeSavedReply(sid: string) {
      saved = removeSavedReply(saved, sid);
      return saved;
    },
  };
}

const g = globalThis as unknown as { __jddTicketSamples?: Store };

/** One in-memory store per server process, seeded on first use. */
export function sampleStore(): Store {
  if (!g.__jddTicketSamples) g.__jddTicketSamples = makeStore();
  return g.__jddTicketSamples;
}
