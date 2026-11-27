'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Buildings, CheckCircle, CurrencyDollar, Lifebuoy } from '@phosphor-icons/react';
import type { FindingArea, Severity } from '@jdd/schema';
import { relativeTime } from '@/lib/relativeTime';
import { TICKET_COLOR, TICKET_LABEL } from '@/lib/ticket-meta';
import type { BriefingPayload } from '@/app/api/briefing/route';
import type { AttentionRow } from '@/lib/attention/types';
import { countSeverities, groupAttention, TICKET_ROWS_IN_STRIP, type AttentionGroupView } from '@/lib/attention/groups';
import { SEVERITY_META } from '@/components/manage/FindingsList';
import AttentionScroll from './AttentionScroll';
import Skeleton from '@/components/shell/Skeleton';
import { todoRowLinkLabel } from '@/lib/attention/sources/leadTodosRule';

/**
 * The briefing, as a strip at the top of the home page: Needs attention and Money.
 *
 * It used to be its own page (/briefing) with a Funnel and a Reconciliation panel in a right
 * rail. Both were removed (Xander, 2026-11-15), which gives Needs attention everything left of a
 * 300px Money column, so a finding's detail sits on its title's line instead of under it.
 *
 * ── Needs attention ───────────────────────────────────────────────────────────
 *
 * One list, in this order: tickets that need a reply (at most three, then a link to the board),
 * then groups by worst severity. A group is a client, or "Agency" for rows that belong to no
 * client. Rows come from two places, merged here and nowhere else:
 *   - the briefing's own: sweep findings, failing payments, never-swept clients;
 *   - every feature-owned source in lib/attention/registry.ts (payload `attention`).
 * The list scrolls inside the panel (AttentionScroll) rather than collapsing behind a button,
 * so everything that needs attention is reachable at once.
 *
 * ── Never says "all clear" without having looked ────────────────────────────
 *
 * A never-swept client is its own grey row, and a source that couldn't be read is a grey
 * "Couldn't check" row, so the Nothing-wrong line shows only when everything was actually read.
 */

function money(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

/** The briefing's own rows, in the shared row shape, so one grouping covers them and the sources. */
function briefingRows(data: BriefingPayload): AttentionRow[] {
  return [
    ...data.issues.map<AttentionRow>((f) => ({
      id: f.id,
      group: { kind: 'client', slug: f.slug, brandName: f.brandName },
      severity: f.severity === 'red' ? 'red' : f.severity === 'amber' ? 'amber' : 'unknown',
      area: f.area,
      title: f.title,
      detail: f.detail,
    })),
    // A declining card is a triage item, not state, so it sits beside the other things to do.
    ...data.money.failing.map<AttentionRow>((x) => ({
      id: `billing:${x.slug}`,
      group: { kind: 'client', slug: x.slug, brandName: x.brandName },
      severity: 'red',
      area: 'billing' satisfies FindingArea,
      title: 'Payment not collecting',
      detail: `Stripe status: ${x.status}`,
    })),
    ...data.stale.map<AttentionRow>((s) => ({
      id: `stale:${s.slug}`,
      group: { kind: 'client', slug: s.slug, brandName: s.brandName },
      severity: 'unknown',
      area: 'site' satisfies FindingArea,
      title: 'Never swept',
      detail: 'No cached reconcile result — state is unknown, not healthy.',
    })),
  ];
}

/** "2 breaking · 1 drifting", from SEVERITY_META's labels so it can't disagree with the icons. */
function summarize(rows: readonly AttentionRow[]): string {
  const c = countSeverities(rows);
  return (['red', 'amber', 'unknown'] as const)
    .filter((s) => c[s])
    .map((s) => `${c[s]} ${SEVERITY_META[s as Severity].label.toLowerCase()}`)
    .join(' · ');
}

/**
 * The strip's two panels hold at least these heights, loaded or not, so the skeleton and the real
 * thing take the same room (no layout shift while loading, 2026-11-27). A long list still grows
 * the panel, as it always did.
 */
const ATTENTION_MIN_H = 'min-h-[236px]';
const MONEY_MIN_H = 'min-h-[236px]';

/**
 * The briefing before it has loaded: the same grid, the same two panels with their real headings,
 * and bars where the rows and figures will be. Swapped for BriefingStrip in place.
 */
export function BriefingSkeleton() {
  return (
    <div data-briefing="" aria-busy="true" aria-label="Loading the briefing" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <section className={`panel flex min-w-0 flex-col gap-1 p-5 ${ATTENTION_MIN_H}`}>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-semibold tracking-tightish text-fg">Needs attention</h2>
          <Skeleton w={180} h={8} />
        </div>
        <div className="flex items-center gap-2 py-2">
          <Skeleton w={14} h={14} radius={4} />
          <Skeleton w={120} h={12} />
        </div>
        {[72, 58, 66].map((w, i) => (
          <div key={i} className="flex items-center gap-2.5 py-2 pl-[17px]">
            <Skeleton w={12} h={12} />
            <Skeleton w={`${w}%`} h={11} />
          </div>
        ))}
      </section>
      <section className={`panel flex flex-col gap-2 p-5 ${MONEY_MIN_H}`}>
        <div className="flex items-center gap-2">
          <CurrencyDollar size={16} />
          <h2 className="font-display text-[15px] font-semibold tracking-tightish text-fg">Money</h2>
        </div>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center justify-between py-1">
            <Skeleton w={90} h={10} />
            <Skeleton w={56} h={10} />
          </div>
        ))}
      </section>
    </div>
  );
}

export default function BriefingStrip({ data }: { data: BriefingPayload }) {
  const rows = useMemo(() => [...briefingRows(data), ...(data.attention ?? [])], [data]);
  const groups = useMemo(() => groupAttention(rows), [rows]);
  const counts = useMemo(() => countSeverities(rows), [rows]);
  const tickets = data.tickets;
  const nothingWrong = groups.length === 0 && tickets.needsAttention.length === 0;

  return (
    <div data-briefing="" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <section className={`panel flex min-w-0 flex-col gap-1 p-5 ${ATTENTION_MIN_H}`}>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-lg font-semibold tracking-tightish text-fg">Needs attention</h2>
          {!nothingWrong && (counts.red > 0 || counts.amber > 0 || counts.unknown > 0) && (
            <div className="flex max-w-[260px] flex-1 items-center justify-end gap-2.5">
              <SevBar counts={counts} />
              <span className="meta shrink-0 whitespace-nowrap">
                {[
                  counts.red ? `${counts.red} breaking` : null,
                  counts.amber ? `${counts.amber} drifting` : null,
                  counts.unknown ? `${counts.unknown} unchecked` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          )}
        </div>

        {nothingWrong ? (
          <div className="flex items-center gap-2 py-1">
            <CheckCircle size={15} weight="fill" style={{ color: 'var(--ok)', flexShrink: 0 }} />
            <p className="text-[13px]">
              Nothing wrong across every client and vendor checked — {data.clientCount} clients, swept{' '}
              {data.checkedAt ? relativeTime(new Date(data.checkedAt).toISOString()) : 'never'}.
            </p>
          </div>
        ) : (
          <AttentionScroll>
            {tickets.needsAttention.length > 0 && <TicketsGroup tickets={tickets} />}
            {groups.map((g, i) => (
              <Group key={g.key} group={g} divided={i > 0 || tickets.needsAttention.length > 0} />
            ))}
          </AttentionScroll>
        )}
      </section>

      <MoneyPanel data={data} />
    </div>
  );
}

/**
 * Tickets waiting on an operator: the list's first group, always. Day-to-day client work, so it
 * leads rather than sorting by severity. Capped so a busy support day can't push every client
 * finding out of view; the rest are a click away on the board (H2).
 */
function TicketsGroup({ tickets }: { tickets: BriefingPayload['tickets'] }) {
  const shown = tickets.needsAttention.slice(0, TICKET_ROWS_IN_STRIP);
  const more = tickets.openCount + tickets.waitingCount - shown.length;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 py-2">
        <Lifebuoy size={14} weight="fill" style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <Link
          href="/tickets"
          className="font-display text-[15px] font-semibold tracking-tightish text-fg hover:text-accent"
        >
          Tickets
        </Link>
        <span className="meta">
          {tickets.openCount} open · {tickets.waitingCount} waiting
        </span>
      </div>
      {shown.map((t) => (
        <Link
          key={t.id}
          href={`/tickets?open=${encodeURIComponent(t.id)}`}
          className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-md py-2 pl-[17px] pr-0.5 transition-colors hover:bg-[var(--surface)] sm:flex-nowrap"
        >
          <span
            className="h-[7px] w-[7px] shrink-0 rounded-full"
            style={{ background: TICKET_COLOR[t.status], boxShadow: `0 0 6px ${TICKET_COLOR[t.status]}` }}
          />
          <span
            className="min-w-0 flex-1 basis-[calc(100%-20px)] text-[13px] sm:basis-0 sm:truncate"
            style={{ color: 'var(--fg-1)' }}
          >
            {t.subject}
          </span>
          <span className="meta ml-[17px] shrink-0 sm:ml-0">{t.siteSlug}</span>
          <span className="meta shrink-0">{TICKET_LABEL[t.status]}</span>
          <span className="meta shrink-0" title={new Date(t.createdAt).toISOString()}>
            {relativeTime(t.createdAt)}
          </span>
        </Link>
      ))}
      {more > 0 && (
        <Link href="/tickets" className="block pb-1.5 pl-[17px] pt-0.5 text-xs font-medium text-accent hover:underline">
          {more} more in Tickets →
        </Link>
      )}
    </div>
  );
}

function Group({ group, divided }: { group: AttentionGroupView; divided: boolean }) {
  const worst = SEVERITY_META[group.rows[0].severity as Severity];
  return (
    <div className={divided ? 'border-t pt-1' : undefined} style={divided ? { borderColor: 'var(--rule)' } : undefined}>
      <div className="flex flex-wrap items-center gap-2 py-2">
        {group.kind === 'agency' ? (
          <Buildings size={14} weight="duotone" style={{ color: 'var(--fg-2)', flexShrink: 0 }} />
        ) : (
          <span
            className="h-[7px] w-[7px] shrink-0 rounded-full"
            style={{ background: worst.color, boxShadow: `0 0 6px ${worst.color}` }}
          />
        )}
        {group.kind === 'agency' ? (
          <span className="font-display text-[15px] font-semibold tracking-tightish text-fg">Agency</span>
        ) : (
          <Link
            href={`/c/${group.slug}/manage/overview`}
            className="font-display text-[15px] font-semibold tracking-tightish text-fg hover:text-accent"
          >
            {group.brandName}
          </Link>
        )}
        <span className="meta">{summarize(group.rows)}</span>
      </div>
      {group.rows.map((r) => (
        <Row key={r.id} row={r} brandName={group.kind === 'client' ? group.brandName : null} />
      ))}
    </div>
  );
}

function Row({ row, brandName }: { row: AttentionRow; brandName: string | null }) {
  const meta = SEVERITY_META[row.severity as Severity];
  const Icon = meta.Icon;
  const body = (
    <>
      <Icon size={14} weight="fill" style={{ color: meta.color, marginTop: 2, flexShrink: 0 }} />
      <div className="min-w-0 flex-1 lg:flex lg:items-baseline lg:gap-2.5">
        <p className="text-[13px] lg:max-w-[65%] lg:shrink-0" style={{ color: 'var(--fg-1)' }}>
          {row.title}
        </p>
        <p className="meta mt-0.5 line-clamp-2 lg:mt-0 lg:block lg:min-w-0 lg:flex-1 lg:truncate" title={row.detail}>
          {row.detail}
        </p>
      </div>
      {row.area && <span className="area-tag shrink-0">{row.area}</span>}
    </>
  );
  const cls =
    'flex items-start gap-2.5 rounded-md py-2 pl-[17px] pr-0.5 transition-colors hover:bg-[var(--surface)]';
  if (!row.href) return <div className={cls}>{body}</div>;
  // A4: a client row that opens somewhere is named for the client it opens; another row says where
  // it goes when its source names it (a lead's open tasks: "Open the To do tab").
  const label = brandName ? `Open ${brandName}` : todoRowLinkLabel(row.id);
  return (
    <Link href={row.href} className={cls} title={label} aria-label={label ? `${label}: ${row.title}` : undefined}>
      {body}
    </Link>
  );
}

function SevBar({ counts }: { counts: { red: number; amber: number; unknown: number } }) {
  return (
    <div className="sev-bar min-w-[48px] flex-1">
      {counts.red > 0 && <span className="s-red" style={{ flexGrow: counts.red }} />}
      {counts.amber > 0 && <span className="s-amber" style={{ flexGrow: counts.amber }} />}
      {counts.unknown > 0 && <span className="s-unknown" style={{ flexGrow: counts.unknown }} />}
    </div>
  );
}

function RailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="meta">{label}</span>
      <span className="font-display text-lg font-semibold tracking-tightish text-fg">{value}</span>
    </div>
  );
}

/** "Oct" from "2026-10". Parsed as local time so the label can't slip to the previous month. */
function monthShort(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleString('en-US', { month: 'short' });
}

/** The tax reserve line: reserved against owed year to date, colored by whether the reserve is
 *  ahead or behind — the same state colors /finances uses in its reserve panel. */
function ReserveLine({ reserve }: { reserve: BriefingPayload['finances']['reserve'] }) {
  const color =
    reserve.state === 'behind' ? 'var(--danger)' : reserve.state === 'ahead' ? 'var(--ok)' : undefined;
  return (
    <p className="meta" style={color ? { color } : undefined}>
      Reserve {money(reserve.reservedCents)} of {money(reserve.owedCents)} owed
      {reserve.state === 'behind'
        ? ` · ${money(reserve.owedCents - reserve.reservedCents)} short`
        : reserve.state === 'ahead'
          ? ` · ${money(reserve.reservedCents - reserve.owedCents)} ahead`
          : ' · on track'}
    </p>
  );
}

function MoneyPanel({ data }: { data: BriefingPayload }) {
  return (
    <section className={`panel flex flex-col gap-2 p-5 ${MONEY_MIN_H}`}>
      <Link href="/finances" className="group -m-1 flex items-center gap-2 rounded-md p-1">
        <CurrencyDollar size={16} />
        <h2 className="font-display text-[15px] font-semibold tracking-tightish text-fg transition-colors group-hover:text-accent">
          Money
        </h2>
        {/* A LABEL, not a warning — running against test keys is the intended state while
            the vendor stack is still being stood up. Turns itself off in live mode. */}
        {data.stripe.mode !== 'live' && (
          <span
            className="rounded-sm border px-1.5 py-0.5 text-2xs font-medium uppercase tracking-wide"
            style={{ borderColor: 'var(--rule)', color: 'var(--fg-3)' }}
            title="Figures below come from Stripe test mode, not live revenue."
          >
            {data.stripe.mode ?? 'no key'}
          </span>
        )}
      </Link>

      {data.finances.configured ? (
        <div className="flex flex-col gap-1 border-b pb-2" style={{ borderColor: 'var(--rule)' }}>
          <RailRow label={`${monthShort(data.finances.month)} net`} value={money(data.finances.netThisMonthCents)} />
          <RailRow label="To set aside" value={money(data.finances.setAsideThisMonthCents)} />
          <RailRow label="Net YTD" value={money(data.finances.netYtdCents)} />
          <ReserveLine reserve={data.finances.reserve} />
        </div>
      ) : (
        <p className="meta border-b pb-2" style={{ color: 'var(--fg-3)', borderColor: 'var(--rule)' }}>
          Finances not configured. Add STRIPE_READONLY_KEY and KV to jdd-ops/.env.
        </p>
      )}

      {data.stripe.error ? (
        <p className="meta" style={{ color: 'var(--warn)' }}>
          Couldn’t read Stripe ({data.stripe.error}). Revenue is unknown, not zero.
        </p>
      ) : (
        <>
          <RailRow label="MRR" value={money(data.stripe.totalMrrCents)} />
          <RailRow label="Overage billed" value={money(data.money.overageBilledCents)} />
          <p className="meta">
            {money(data.stripe.attributedMrrCents)} tied to a client
            {data.stripe.unattributedCount > 0 && (
              <>
                {' · '}
                <span style={{ color: 'var(--warn)' }}>
                  {money(data.stripe.unattributedCents)} across {data.stripe.unattributedCount} subscription
                  {data.stripe.unattributedCount === 1 ? '' : 's'} matched to no client
                </span>
              </>
            )}
            {data.stripe.truncated && ' · more than 500 active subscriptions — total is partial'}
          </p>
        </>
      )}

      <div className="flex flex-col gap-1 border-t pt-2" style={{ borderColor: 'var(--rule)' }}>
        <p className="meta">Renewing in the next 14 days</p>
        {data.money.renewingSoon.length === 0 ? (
          <p className="meta">None.</p>
        ) : (
          data.money.renewingSoon.map((r) => (
            <Link key={r.slug} href={`/c/${r.slug}/account`} className="meta hover:text-accent">
              {r.brandName} — {new Date(r.at).toISOString().slice(0, 10)} · {money(r.amountCents ?? 0)}
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
