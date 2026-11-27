'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { ReadinessLight } from '@jdd/schema';
import ReadinessChips from './ReadinessChips';
import { Stack, ClipboardText, Wrench, Warning } from '@phosphor-icons/react';
import { PENDING_ONBOARDING_LABEL, WAITING_ON_FORM } from '@/lib/onboardingFormState';
import type { ClientContext, ClientState, OpsConfig, RunbookState } from '@/lib/types';
import { buildRunbook, PLAN_LABEL } from '@/lib/runbook-content';
import { firstIncomplete, flatten, progressOf } from '@/lib/runbook-nav';
import { effectiveStatus } from '@/lib/kanban';
import { STATUS_LABEL, STATUS_COLOR } from '@/lib/status-meta';
import { relativeTime, absoluteTime } from '@/lib/relativeTime';
import type { ClientHealth } from '@/lib/health';
import type { AttentionItem } from '@/lib/attention';
import PhaseMeter from '@/components/PhaseMeter';
import { toolHref, type ClientTool } from '@/lib/buildSteps';
import { SITE_BUILD } from '@/lib/site-build-copy';
import { tradeLabel, verticalOfMockupSlug } from '@/lib/mockups';

/**
 * One client, as a card.
 *
 * The name is the biggest thing on it, deliberately. This grid exists so you can find the
 * client you're already thinking of, and every pixel spent on chrome above the name is a
 * pixel spent on something you weren't looking for.
 *
 * The colour band along the top is the client's OWN accent, read from site.ts. That is what
 * makes a wall of cards navigable at 15–50 clients: you learn a client's colour long before
 * you finish reading its name, so the grid becomes recognisable rather than merely readable.
 * Clients with no readable site.ts fall back to the rule colour and simply look neutral.
 *
 * Card content changes with life stage, same principle as the row it replaced: in-flight
 * clients show how far through onboarding they are; live clients show where they serve from,
 * because a full meter reading "12/12" is stale trivia on a site that shipped months ago.
 */
export default function ClientCard({
  ctx, clientState, config, health, lastTouched, attention, onSelect, highlight, readiness, unpaid = null, onRemoved, formWaiting = false,
}: {
  /**
   * A funnel client whose own onboarding form hasn't arrived from the agency site yet
   * (/api/clients/onboarding-forms). Informs only: nothing on the card is held back by it.
   */
  formWaiting?: boolean;
  /**
   * A client promoted before payment (site builds, 2026-11-27): where its order stands, from
   * /api/clients/unpaid. Awaiting payment while it waits; Payment cancelled, with Remove, once the
   * order was cancelled or expired.
   */
  unpaid?: { status: string | null; updatedAt: number | null; since: string; mockup: string } | null;
  /** The card's client folder was removed (Remove, P21). */
  onRemoved?: (slug: string) => void;
  /** Present only for a client closed on a call (from `/api/sales/readiness`). */
  readiness?: {
    orderId: string;
    leadId: string;
    lights: ReadinessLight[];
    resumeStep: string | null;
    canResendInvite: boolean;
  };
  ctx: ClientContext;
  clientState: ClientState | undefined;
  config: OpsConfig;
  health?: ClientHealth;
  lastTouched?: string;
  attention?: AttentionItem;
  onSelect: () => void;
  /** Just created from a converted lead: ring it briefly so it is findable in a full grid. */
  highlight?: boolean;
}) {
  const phases = useMemo(() => buildRunbook(ctx, config), [ctx, config]);
  const nodes = useMemo(() => flatten(phases), [phases]);
  const done = useMemo(
    () => new Set(Object.entries(clientState?.steps ?? {}).filter(([, v]) => v).map(([k]) => k)),
    [clientState],
  );
  const { total, completed } = progressOf(nodes, done);
  const next = firstIncomplete(nodes, done);

  const state = useMemo<RunbookState>(
    () => (clientState ? { [ctx.slug]: clientState } : {}),
    [ctx.slug, clientState],
  );
  const status = effectiveStatus(ctx, state);
  const isLive = status === 'live';

  const accent = ctx.sites[0]?.accent ?? null;
  const cancelled = unpaid?.status === 'cancelled' || unpaid?.status === 'expired';
  const band = unpaid
    ? cancelled ? 'var(--danger)' : 'var(--warn)'
    : attention
    ? attention.kind === 'down'
      ? 'var(--danger)'
      : 'var(--warn)'
    : (accent ?? 'var(--rule-strong)');

  const up = health?.http?.ok;
  const dot = up === undefined ? null : up ? 'var(--ok)' : 'var(--danger)';

  return (
    <div
      id={`client-card-${ctx.slug}`}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`panel group relative flex cursor-pointer flex-col overflow-hidden p-0 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-accent hover:shadow-panel focus:outline-none focus-visible:ring-2 focus-visible:ring-uiAccent${highlight ? ' client-new-highlight' : ''}`}
    >
      {/* The client's own colour. Also the attention signal when something is wrong — one
          band doing both jobs, because a card can only have one most-important fact. */}
      <span aria-hidden className="h-1 w-full shrink-0" style={{ background: band }} />

      <div className="flex min-w-0 flex-1 flex-col gap-3.5 p-6">
        <div className="min-w-0">
          {/* Big, tight, and allowed two lines — a truncated brand name defeats the point. */}
          <h3 className="font-display text-[30px] font-semibold leading-[1.08] tracking-tightish text-fg">
            {ctx.brandName}
          </h3>
          <p className="mono mt-1 truncate text-xs text-fg3">{ctx.slug}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {/* The permanent test client (a `_`-prefixed folder) is hidden by default and only
              shown via the "Show test client" toggle. When it IS shown, badge it so it can't be
              mistaken for a real client. */}
          {ctx.slug.startsWith('_') && (
            <span
              className="rounded px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-wide"
              style={{ background: 'var(--warn-glow)', color: 'var(--warn)' }}
            >
              Test
            </span>
          )}
          {unpaid && (
            <span
              data-unpaid-chip=""
              className="rounded-full px-2 text-2xs font-semibold leading-[18px]"
              style={cancelled ? { background: 'var(--danger-glow)', color: 'var(--danger)' } : { background: 'var(--warn-glow)', color: 'var(--warn)' }}
            >
              {cancelled ? SITE_BUILD.paymentCancelled : SITE_BUILD.awaitingPayment}
            </span>
          )}
          {formWaiting && (
            <span
              data-onboarding-form-chip=""
              title={WAITING_ON_FORM}
              className="flex items-center gap-1 text-xs font-medium"
              style={{ color: 'var(--warn)' }}
            >
              <Warning size={12} weight="fill" />
              {PENDING_ONBOARDING_LABEL}
            </span>
          )}
          <span className="text-[13px] text-fg3">{PLAN_LABEL[ctx.plan]}</span>
          <span aria-hidden className="text-fg3">·</span>
          <span className="text-[13px] font-medium" style={{ color: STATUS_COLOR[status] }}>
            {STATUS_LABEL[status]}
          </span>
          {ctx.isEnterprise && ctx.sites.length > 1 && (
            <span className="meta" style={{ color: 'var(--accent)' }}>
              {ctx.sites.length} sites
            </span>
          )}
        </div>

        {/* Life-stage slot */}
        <div className="mt-auto flex flex-col gap-1.5">
          {isLive ? (
            <span className="mono truncate text-xs text-fg3" title={health?.liveUrl ?? undefined}>
              {health?.liveUrl ? health.liveUrl.replace(/^https?:\/\//, '') : '—'}
            </span>
          ) : (
            <>
              <PhaseMeter phases={phases} done={done} color={STATUS_COLOR[status]} />
              <span className="meta">
                {completed}/{total} steps
                {next ? ` · next: ${next.step.title}` : ''}
              </span>
            </>
          )}

          <div className="flex items-center gap-2 text-xs text-fg3">
            {dot && (
              <span className="flex items-center gap-1.5">
                <span
                  className="h-[6px] w-[6px] rounded-full"
                  style={{ background: dot, boxShadow: `0 0 6px 1px ${dot}` }}
                />
                <span style={{ color: dot }}>{up ? 'up' : 'down'}</span>
              </span>
            )}
            {lastTouched && (
              <span title={absoluteTime(lastTouched)}>touched {relativeTime(lastTouched)}</span>
            )}
          </div>

          {unpaid && <UnpaidLine unpaid={unpaid} cancelled={cancelled} />}
          {unpaid && cancelled && <RemoveUnpaid slug={ctx.slug} business={ctx.brandName} onRemoved={onRemoved} />}

          {attention && (
            <p
              className="text-2xs font-medium"
              style={{ color: attention.kind === 'down' ? 'var(--danger)' : 'var(--warn)' }}
            >
              {attention.reason}
            </p>
          )}

          {/* Closed on a call: the four readiness lights, plus Resume / Resend invite while the
              close still needs something from us. */}
          {readiness && (
            <div className="mt-1 flex flex-col gap-2">
              <ReadinessChips lights={readiness.lights} />
              {(readiness.resumeStep || readiness.canResendInvite) && (
                <div className="flex flex-wrap gap-1.5">
                  {readiness.resumeStep && (
                    <Link
                      href={`/leads/${readiness.leadId}/close`}
                      onClick={(e) => e.stopPropagation()}
                      className="btn btn-xs"
                    >
                      Resume
                    </Link>
                  )}
                  {readiness.canResendInvite && <ResendInvite orderId={readiness.orderId} />}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Straight to a tool, skipping the shell's status routing. Always in the DOM (so it
          doesn't reflow on hover) but only visible on hover/focus-within. */}
      <div className="flex items-center gap-1 border-t border-rule px-3 py-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <ToolLink slug={ctx.slug} tool="build" label="Build" icon={<Stack size={12} />} />
        <ToolLink slug={ctx.slug} tool="onboard" label="Onboard" icon={<ClipboardText size={12} />} />
        <ToolLink slug={ctx.slug} tool="manage" label="Manage" icon={<Wrench size={12} />} />
      </div>
    </div>
  );
}

/** Revoke the open portal invite and send a fresh one (the agency does both). */
function ResendInvite({ orderId }: { orderId: string }) {
  const [label, setLabel] = useState('Resend invite');
  return (
    <button
      type="button"
      className="btn btn-xs"
      onClick={async (e) => {
        e.stopPropagation();
        setLabel('Sending…');
        const res = await fetch(`/api/sales/orders/${orderId}/resend-invite`, { method: 'POST' }).catch(() => null);
        setLabel(res?.ok ? 'Invite sent' : 'Couldn’t send');
      }}
    >
      {label}
    </button>
  );
}

function ToolLink({
  slug, tool, label, icon,
}: {
  slug: string;
  tool: ClientTool;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      // Onboard is Build's step 3 (lib/buildSteps.ts), not a route of its own.
      href={toolHref(slug, tool)}
      // The card itself is clickable; without this a tool click would also fire the card's
      // handler and race two navigations.
      onClick={(e) => e.stopPropagation()}
      className="btn btn-xs"
    >
      {icon} {label}
    </Link>
  );
}

const day = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** P18 while the order waits, P20 once it was cancelled or expired. */
function UnpaidLine({ unpaid, cancelled }: { unpaid: NonNullable<Parameters<typeof ClientCard>[0]['unpaid']>; cancelled: boolean }) {
  const vertical = verticalOfMockupSlug(unpaid.mockup);
  const trade = vertical ? tradeLabel(vertical) : unpaid.mockup;
  const text = cancelled
    ? unpaid.status === 'expired' ? SITE_BUILD.expiredLine(day(unpaid.updatedAt)) : SITE_BUILD.cancelledLine(day(unpaid.updatedAt))
    : SITE_BUILD.promotedFromLine(trade, day(unpaid.since), day(unpaid.updatedAt ?? unpaid.since));
  return <p className="text-2xs text-fg3">{text}</p>;
}

/** Remove (P21), confirmed first (P23, P24): deletes the unpaid client's folder only. */
function RemoveUnpaid({ slug, business, onRemoved }: { slug: string; business: string; onRemoved?: (slug: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/clients/${encodeURIComponent(slug)}/remove-unpaid`, { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.ok) {
        setConfirm(false);
        onRemoved?.(slug);
        return;
      }
      setError(data.error ?? `HTTP ${res.status}`);
    } catch {
      setError("Couldn't reach the console server.");
    }
    setBusy(false);
  }
  return (
    <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="btn btn-xs" onClick={() => setConfirm(true)}>{SITE_BUILD.remove}</button>
      {confirm && (
        <div
          className="fixed inset-0 z-[130] grid place-items-center px-4"
          style={{ background: 'rgba(20,18,12,0.42)' }}
          onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setConfirm(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`remove-${slug}`}
            className="flex w-full max-w-[370px] flex-col gap-3 rounded-[14px] border border-rule p-[18px] text-left"
            style={{ background: 'var(--panel)', boxShadow: '0 30px 60px -20px rgba(20,18,12,0.5)' }}
          >
            <h2 id={`remove-${slug}`} className="font-display text-[21px] font-bold leading-[1.08] text-fg">{SITE_BUILD.removeTitle(business)}</h2>
            <p className="text-[13px] text-fg2">{SITE_BUILD.removeBody}</p>
            {error && <p className="text-[12.5px] font-medium" style={{ color: 'var(--danger)' }}>{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-sm" style={{ borderColor: 'transparent' }} disabled={busy} onClick={() => setConfirm(false)}>Cancel</button>
              <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={remove}>{SITE_BUILD.remove}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
