'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  ArrowRight,
  ArrowsClockwise,
  CalendarBlank,
  ChatText,
  CurrencyDollar,
  Funnel,
  Lifebuoy,
  SpinnerGap,
  Users,
  WarningCircle,
  type Icon,
} from '@phosphor-icons/react';
import type { BriefingPayload } from '@/app/api/briefing/route';
import { relativeTime } from '@/lib/relativeTime';
import { todayDay } from '@/lib/meetingTime';
import { badgeView, type HomeBadgeKind, type HomeCounts } from '@/lib/homeBadges';
import PageHeader from '@/components/shell/PageHeader';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import BriefingStrip, { BriefingSkeleton } from './BriefingStrip';
import Skeleton from '@/components/shell/Skeleton';

/**
 * The console's front door: one card per section, then the briefing as a strip.
 *
 * History, because each step undid a real problem: the root was the client roster, then a
 * Kanban board, then a tool picker, then the briefing (a triage screen you landed in before
 * deciding what you came to do), then a static card hub with the briefing behind its own card.
 * Then the briefing's two useful parts (Needs attention, Money) sat on top of the cards (Xander,
 * 2026-11-15). Since 2026-11-27 they sit under them: the cards are the first thing on the page, and
 * the slower briefing loads in below without pushing them down.
 * /briefing redirects here.
 *
 * Two reads, deliberately separate so neither waits on the other:
 *   - /api/briefing for the strip (cached sweeps, client records, tickets, sources, one Stripe list);
 *   - /api/home/counts for the card badges (two ZCOUNTs and one day of meetings in KV).
 * The cards render at once, at the top. The status line and the strip below the cards render at
 * once too, as placeholders the size of what they hold (BriefingSkeleton, Skeleton), and the data
 * fills those same places, so nothing on the page moves when it arrives (2026-11-27).
 *
 * Both re-read when the tab regains focus, at most every 30s — a re-fetch, never a sweep. Sweeping
 * every client is the one expensive action here, so it is the bar's refresh button and never
 * automatic.
 */

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const REFOCUS_THROTTLE_MS = 30_000;

type HubCard = {
  href: string;
  title: string;
  blurb: string;
  Icon: Icon;
  tier: 'primary' | 'secondary';
  badge?: HomeBadgeKind;
};

/**
 * The order is the order Xander reads the business in (2026-11-15): who the clients are, who
 * might become one, what they need, when you're meeting them; then the money and the records.
 */
const CARDS: HubCard[] = [
  {
    href: '/clients',
    title: 'Clients',
    blurb: 'The searchable roster — find a client and open them.',
    Icon: Users,
    tier: 'primary',
    badge: 'clients',
  },
  {
    href: '/leads',
    title: 'Leads',
    blurb: 'The sales funnel — prospects from the agency site and demo-agent calls, before they sign.',
    Icon: Funnel,
    tier: 'primary',
    badge: 'leads',
  },
  {
    href: '/tickets',
    title: 'Tickets',
    blurb: 'Support queue — triage, reply, change status.',
    Icon: Lifebuoy,
    tier: 'primary',
    badge: 'tickets',
  },
  {
    href: '/calendar',
    title: 'Calendar',
    blurb: 'Scheduled meetings — calls and video, by day. Book one straight from a lead.',
    Icon: CalendarBlank,
    tier: 'primary',
    badge: 'calendar',
  },
  {
    href: '/finances',
    title: 'Finances',
    blurb: 'Income, expenses, draws and the tax reserve — the money side of the business.',
    Icon: CurrencyDollar,
    tier: 'secondary',
  },
  {
    href: '/archive',
    title: 'Archive',
    blurb: 'Torn-down clients, newest first.',
    Icon: Archive,
    tier: 'secondary',
  },
  {
    href: '/sms-consent',
    title: 'SMS consent',
    blurb: 'Who agreed to be texted, and at which number.',
    Icon: ChatText,
    tier: 'secondary',
  },
];

export default function HubView() {
  const [data, setData] = useState<BriefingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState(false);
  const [counts, setCounts] = useState<HomeCounts | null>(null);
  const hasData = useRef(false);
  const lastFetch = useRef(0);

  const loadBriefing = useCallback(async () => {
    try {
      const res = await fetch('/api/briefing', { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) {
        const msg = body?.error ?? `Failed (${res.status})`;
        if (hasData.current) setWarning(msg);
        else setError(msg);
      } else {
        setData(body as BriefingPayload);
        hasData.current = true;
        setError(null);
        setWarning(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (hasData.current) setWarning(msg);
      else setError(msg);
    }
  }, []);

  const loadCounts = useCallback(async () => {
    // Only the day comes from here (this machine's date, as /calendar uses). The boards' last-opened
    // stamps live in console KV and the route reads them itself (lib/boardOpened).
    const q = new URLSearchParams({ day: todayDay() });
    try {
      const res = await fetch(`/api/home/counts?${q}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setCounts((await res.json()) as HomeCounts);
    } catch {
      // Every badge becomes a grey "?" rather than vanishing: no badge would read as "nothing new".
      setCounts({ clients: 'error', leads: 'error', tickets: 'error', calendar: 'error' });
    }
  }, []);

  useEffect(() => {
    lastFetch.current = Date.now();
    void loadCounts();
    void loadBriefing();
  }, [loadBriefing, loadCounts]);

  useEffect(() => {
    function onFocus() {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastFetch.current < REFOCUS_THROTTLE_MS) return;
      lastFetch.current = Date.now();
      void loadCounts();
      void loadBriefing();
    }
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [loadBriefing, loadCounts]);

  const sweepAll = useCallback(async () => {
    setSweeping(true);
    try {
      const res = await fetch('/api/manage/reconcile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        // No `fixtures` key on purpose: the route resolves the same CONSOLE_INCLUDE_FIXTURES this
        // payload was built from, so the sweep covers exactly what the screen shows.
        body: JSON.stringify({ all: true }),
      });
      const body = await res.json();
      if (!res.ok) {
        const msg = body?.error ?? `Sweep failed (${res.status})`;
        if (hasData.current) setWarning(msg);
        else setError(msg);
      }
      await loadBriefing();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (hasData.current) setWarning(msg);
      else setError(msg);
    } finally {
      setSweeping(false);
    }
  }, [loadBriefing]);

  const isStale = data ? !data.checkedAt || Date.now() - data.checkedAt > STALE_AFTER_MS : false;

  return (
    <>
      <RefreshButton onClick={sweepAll} busy={sweeping} />
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-4 p-6">
        <PageHeader
          title="Console"
          lede={
            data ? (
              <>
                {data.clientCount} client{data.clientCount === 1 ? '' : 's'}
                {data.includingFixtures && ' · including fixtures'}
                {data.checkedAt ? (
                  <span style={isStale ? { color: 'var(--warn)' } : undefined}>
                    {' · swept '}
                    {relativeTime(new Date(data.checkedAt).toISOString())}
                  </span>
                ) : (
                  <span style={{ color: 'var(--warn)' }}> · never swept</span>
                )}
              </>
            ) : error ? (
              // Holds the line's height, so the page doesn't jump up and back.
              <span aria-hidden>&nbsp;</span>
            ) : (
              // The status line is always there: a bar until the briefing answers, then the words
              // in the same place. It used to appear late and push the whole page down.
              <Skeleton w={190} h={10} />
            )
          }
        />

        {/* Primary: the four you open daily. */}
        <div className="mt-2 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {CARDS.filter((c) => c.tier === 'primary').map((c) => (
            <PrimaryCard key={c.href} card={c} counts={counts} />
          ))}
        </div>

        {/* Secondary: reached often, but not where the day starts. */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.filter((c) => c.tier === 'secondary').map((c) => (
            <SecondaryCard key={c.href} card={c} />
          ))}
        </div>

        {/* The briefing under the cards (Xander, 2026-11-27): the cards paint at once at the top, and
            the slower briefing (Needs attention, Money, then the sweep notice) loads in below them. */}
        <div className="mt-2 flex flex-col gap-4">
        {warning && (
          <WarnBanner
            message={warning}
            onRetry={loadBriefing}
            onDismiss={() => setWarning(null)}
            busy={sweeping}
          />
        )}

        {data ? (
          <BriefingStrip data={data} />
        ) : error ? (
          <div className="panel max-w-md p-6">
            <h3 className="mb-1 font-display text-base font-medium" style={{ color: 'var(--danger)' }}>
              Couldn&apos;t load the briefing
            </h3>
            <p className="text-xs text-fg2">{error}</p>
            <button type="button" onClick={loadBriefing} className="btn btn-sm mt-3">
              <ArrowsClockwise size={13} /> Try again
            </button>
          </div>
        ) : (
          <BriefingSkeleton />
        )}

        {/* Under the strip, not above it: it can only be known once the briefing answers, and above
            it would push Needs attention and Money down as it arrived. The status line under the
            title already turns amber when the sweep is stale. */}
        {data && isStale && (
          <div
            className="flex flex-wrap items-center gap-3 rounded-[10px] border p-3"
            style={{ borderColor: 'var(--warn)', background: 'var(--warn-glow)' }}
          >
            <WarningCircle size={15} weight="fill" style={{ color: 'var(--warn)', flexShrink: 0 }} />
            <p className="text-[13px]" style={{ color: 'var(--fg-1)' }}>
              {data.checkedAt
                ? `The last sweep was ${relativeTime(new Date(data.checkedAt).toISOString())} — this may be out of date.`
                : 'No client has ever been swept — nothing on this page has been checked.'}
            </p>
            <button type="button" className="btn btn-sm ml-auto shrink-0" onClick={sweepAll} disabled={sweeping}>
              {sweeping ? <SpinnerGap size={12} className="animate-spin" /> : <ArrowsClockwise size={12} />}
              {sweeping ? 'Sweeping…' : 'Sweep all'}
            </button>
          </div>
        )}
        </div>
      </div>
    </>
  );
}

/**
 * A count in a circle over the card's top-left corner, ringed in the page colour so it reads as
 * its own mark. Coral filled for "new since you last looked", coral outline for today's meetings,
 * grey "?" when the count couldn't be read. Hidden at zero. Wording: lib/homeBadges.ts.
 */
function Badge({ kind, counts }: { kind: HomeBadgeKind; counts: HomeCounts | null }) {
  const view = badgeView(kind, counts?.[kind]);
  if (!view) return null;
  const tone =
    view.style === 'new'
      ? 'bg-[var(--accent-2)] text-[var(--on-accent-2)]'
      : view.style === 'today'
        ? 'border-[1.5px] border-[var(--accent-2)] bg-[var(--panel)] text-[var(--accent-2)]'
        : 'border-[1.5px] border-[var(--rule-strong)] bg-[var(--panel)] text-fg3';
  return (
    <span
      title={view.title}
      aria-hidden
      className={`absolute -left-2 -top-2 inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[11.5px] font-semibold leading-none tabular-nums shadow-[0_0_0_2px_var(--bg)] ${tone}`}
    >
      {view.text}
    </span>
  );
}

function PrimaryCard({ card: { href, title, blurb, Icon, badge }, counts }: { card: HubCard; counts: HomeCounts | null }) {
  const view = badge ? badgeView(badge, counts?.[badge]) : null;
  return (
    <Link
      href={href}
      aria-label={view ? `${title}${view.srSuffix}` : undefined}
      className="panel group relative flex flex-col gap-3 p-5 transition-colors hover:border-[var(--accent)]"
    >
      {badge && <Badge kind={badge} counts={counts} />}
      <div className="flex items-center justify-between">
        <Icon size={24} weight="duotone" style={{ color: 'var(--accent)' }} />
        <ArrowRight
          size={16}
          weight="bold"
          className="text-fg3 transition-colors group-hover:text-accent"
        />
      </div>
      <h2 className="font-display text-xl font-semibold tracking-tightish text-fg transition-colors group-hover:text-accent">
        {title}
      </h2>
      <p className="text-[13px] leading-snug text-fg3">{blurb}</p>
    </Link>
  );
}

function SecondaryCard({ card: { href, title, blurb, Icon } }: { card: HubCard }) {
  return (
    <Link
      href={href}
      className="panel group flex flex-col gap-2 p-4 transition-colors hover:border-[var(--accent)]"
    >
      <Icon size={18} weight="duotone" className="text-fg2 transition-colors group-hover:text-accent" />
      <h2 className="font-display text-[15px] font-semibold tracking-tightish text-fg transition-colors group-hover:text-accent">
        {title}
      </h2>
      <p className="meta leading-snug">{blurb}</p>
    </Link>
  );
}
