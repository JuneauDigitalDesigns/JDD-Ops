'use client';

/**
 * A trade mockup's Onboard step at rest: which lead the close is for.
 *
 * Onboard always opens (Xander, 2026-11-27), but the close is a lead's: its order, terms and payment
 * are keyed to a lead, and nothing about a business may be invented. So the step asks for the lead.
 * Picking one does exactly what dropping it on the board's Site builds tile does
 * (`POST /api/leads/{id}/site-build`): the mockup is filled from the lead card, and the step opens
 * on the close wizard's Order.
 *
 * Nothing is listed until something is typed: the client may be watching on a screen share, and the
 * board's other leads are not theirs to see.
 */
import { useEffect, useMemo, useState } from 'react';
import { normaliseStage } from '@/lib/leadStages';
import { onboardHref } from '@/lib/buildSteps';
import { SITE_BUILD } from '@/lib/site-build-copy';
import type { QueuedLead } from '@/lib/leadTypes';

/** The board's open stages: a lead in them can still be closed. */
const OPEN_STAGES = new Set(['new', 'contacted', 'scheduled']);

/** Lower-cased words of a lead to search, and digits of its phone. */
export function leadMatches(lead: Pick<QueuedLead, 'businessName' | 'name' | 'phone' | 'mainTown'>, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return false;
  const digits = q.replace(/\D/g, '');
  const text = [lead.businessName, lead.name, lead.mainTown].filter(Boolean).join(' ').toLowerCase();
  if (text.includes(q)) return true;
  return digits.length >= 3 && (lead.phone ?? '').replace(/\D/g, '').includes(digits);
}

export default function MockupLeadPick({ slug, vertical }: { slug: string; vertical: string }) {
  const [leads, setLeads] = useState<QueuedLead[] | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    fetch('/api/leads')
      .then((r) => r.json())
      .then((j: { leads?: QueuedLead[]; error?: string }) => {
        if (!live) return;
        if (j.error) setError(j.error);
        setLeads((j.leads ?? []).filter((l) => OPEN_STAGES.has(normaliseStage(l))));
      })
      .catch(() => live && setError('Could not read the lead queue.'));
    return () => {
      live = false;
    };
  }, []);

  const matches = useMemo(() => (leads ?? []).filter((l) => leadMatches(l, query)).slice(0, 8), [leads, query]);

  async function pick(lead: QueuedLead) {
    setBusy(lead.id);
    setError(null);
    const res = await fetch(`/api/leads/${encodeURIComponent(lead.id)}/site-build`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ vertical }),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    if (!res || !res.ok) {
      setBusy(null);
      setError(typeof j.error === 'string' ? j.error : 'Could not start the site build.');
      return;
    }
    // A full load: the server reads the lead the mockup now holds and hands the step its close.
    window.location.assign(onboardHref(slug));
  }

  return (
    <div className="relative z-10 mx-auto flex max-w-[560px] flex-col gap-3 px-6 pt-16" data-mockup-lead-pick>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-fg">{SITE_BUILD.lead}</span>
        <input
          className="input"
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={SITE_BUILD.searchLeads}
          disabled={busy !== null}
        />
      </label>
      {query.trim().length >= 2 && leads !== null && (
        <ul className="flex flex-col gap-1.5" data-lead-matches>
          {matches.length === 0 && <li className="text-sm text-fg3">{SITE_BUILD.noLeadMatch}</li>}
          {matches.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                onClick={() => pick(l)}
                disabled={busy !== null}
                className="flex w-full items-baseline justify-between gap-3 rounded-[10px] border border-rule bg-panel px-3.5 py-2.5 text-left hover:bg-surface disabled:opacity-60"
              >
                <span className="font-medium text-fg">{l.businessName || l.name}</span>
                <span className="text-xs text-fg3">{[l.businessName ? l.name : null, l.mainTown].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-[var(--danger,#b42318)]">{error}</p>}
    </div>
  );
}
