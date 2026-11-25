'use client';

import { useCallback, useEffect, useState } from 'react';
import { SpinnerGap, Warning } from '@phosphor-icons/react';
import { PLAN_LABELS } from '@jdd/schema';
import { useManage } from './ManageContext';

/**
 * Starter + AI Receptionist → Starter (the website plan), D7: operator initiated, at the end of
 * the paid period. Two steps weeks apart, like the Growth downgrade:
 *   1. Email the client the terms. The agency schedules the change in Stripe, and the portal record
 *      moves to `website` when it lands.
 *   2. Once the portal shows `website`: a typed confirmation, then the console writes the past-call
 *      history, deletes the Make clone, puts the owner's line back on the site and clears the voice
 *      keys. The Airtable base and the Retell agent are kept, and the number is not released.
 */
interface Status {
  recordPlan?: string;
  planChange?: { status: string; effectiveAt: number } | null;
  email?: string;
  error?: string;
}
interface Result {
  ok?: boolean;
  error?: string;
  note?: string;
  clearedKeys?: string[];
  kept?: { airtableBase: string | null; retellAgent: string | null; note: string };
  twilioNumber?: { number: string; releaseOn: string; note: string } | null;
}

export default function WebsiteDowngradePanel({
  slug,
  onClose,
  onDone,
}: {
  slug: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const { confirmWrite } = useManage();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSlug, setConfirmSlug] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const website = PLAN_LABELS.website.name;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/manage/plan/downgrade/request?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' });
      setStatus((await res.json()) as Status);
    } catch (e) {
      setStatus({ error: e instanceof Error ? e.message : 'Could not read billing.' });
    }
  }, [slug]);
  useEffect(() => {
    void load();
  }, [load]);

  async function request() {
    const go = await confirmWrite({
      title: `Email the client the ${website} terms`,
      effect: `Emails ${status?.email ?? 'the client'} a link to accept the ${website} terms. When they accept, Stripe moves ${slug} to ${website} at the end of the paid period.`,
    });
    if (!go) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/manage/plan/downgrade/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, targetPlan: 'website' }),
      });
      const body = (await res.json()) as Status;
      if (!res.ok) setError(body.error ?? 'Request failed.');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/manage/plan/downgrade/execute-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, confirmSlug }),
      });
      const body = (await res.json()) as Result;
      if (!res.ok || !body.ok) setError(body.error ?? 'Downgrade failed.');
      else {
        setResult(body);
        onDone();
      }
    } finally {
      setBusy(false);
    }
  }

  const landed = status?.recordPlan === 'website';
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-6"
      style={{ background: 'rgba(4,8,18,0.86)', backdropFilter: 'blur(8px)' }}
      onClick={() => !busy && onClose()}
    >
      <div className="panel w-full max-w-[560px] p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 font-display text-lg font-medium">
          Move {slug} to {website}?
        </h3>
        {status?.error && (
          <p className="mb-3 text-xs" style={{ color: 'var(--danger)' }}>
            {status.error}
          </p>
        )}

        {!result && (
          <>
            <p className="mb-2 text-xs leading-[1.6] text-fg2">
              {landed
                ? 'The portal record is on the website plan: the change has taken effect.'
                : status?.planChange
                  ? `Scheduled (${status.planChange.status}). The portal follows at the end of the paid period.`
                  : `Not requested. The client accepts the ${website} terms, and Stripe moves them at the end of their paid period.`}
            </p>
            <button
              type="button"
              className="btn btn-sm mb-4"
              disabled={busy || landed || Boolean(status?.planChange)}
              onClick={() => void request()}
            >
              Email the client the {website} terms
            </button>

            <p className="mb-2 text-xs leading-[1.6] text-fg2">
              Once it has landed, this records the past calls on the portal, deletes the Make clone, puts the owner&apos;s own line back
              on the site, clears the voice keys here and on Vercel, and redeploys. It keeps the Airtable base and the Retell agent and
              LLM, and it does not release the Twilio number: the client has 30 days to port it out.
            </p>
            <p className="mb-2 text-xs leading-[1.6] text-fg2">
              The client loses the Customers board; the Inbox stays, and past calls stay viewable.
            </p>
            <label htmlFor="websiteDowngradeSlug" className="field-label">
              Type {slug} to confirm
            </label>
            <input
              id="websiteDowngradeSlug"
              className="input mb-3"
              value={confirmSlug}
              onChange={(e) => setConfirmSlug(e.target.value)}
              disabled={!landed}
            />
          </>
        )}

        {error && (
          <p className="mb-3 flex items-center gap-1 text-xs" style={{ color: 'var(--danger)' }}>
            <Warning size={12} weight="fill" /> {error}
          </p>
        )}

        {result && (
          <div className="mb-3 flex flex-col gap-2 text-xs leading-[1.6] text-fg2">
            <p>{result.note}</p>
            <p>Cleared from .env.local: {result.clearedKeys?.join(', ') || 'nothing'}.</p>
            {result.kept && <p>{result.kept.note}</p>}
            {result.twilioNumber && <p>{result.twilioNumber.note}</p>}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" disabled={busy} onClick={onClose}>
            {result ? 'Close' : 'Cancel'}
          </button>
          {!result && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy || !landed || confirmSlug.trim() !== slug}
              onClick={() => void run()}
            >
              {busy ? <SpinnerGap size={13} className="animate-spin" /> : null}
              Move to {website}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
