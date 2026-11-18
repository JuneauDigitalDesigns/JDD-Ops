'use client';
// The Business Profile report: what the client's Google listing shows now, item by item, beside
// what JDD has that should go on it.
//
// Read from the public Places API (New) today (lib/gbpReport.ts says why the shape is ready for
// the Business Profile API later). "Could not check" is its own state and never reads as a pass:
// with no key, no listing, or no answer from Google, every profile cell says so, and JDD's own
// values still show, because they are what the operator types into the profile either way.
//
// NOTHING CALLS GOOGLE UNTIL THE BUTTON IS PRESSED (Xander, 2026-11-18). Opening the step loads
// the preview only: JDD's values and the query a run would send, or the place ID it would read.
// Generate report (then Check again) runs it. Pinning or unpinning reloads the preview and drops the
// last run's result, which described a different listing. The three requests are in
// lib/gbpReportActions.ts, where the test counts them.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowClockwise, ArrowSquareOut, CheckCircle, Info, MagnifyingGlass, MinusCircle, PushPin, SpinnerGap, Warning } from '@phosphor-icons/react';
import type { ItemStatus } from '@/lib/gbpReport';
import { gbpReportActions, plannedRun, type GbpPreview, type GbpRun } from '@/lib/gbpReportActions';
import type { SiteInfo } from '@/lib/types';

const STATUS: Record<'ok' | 'work' | 'info' | 'null', { label: string; color: string; Icon: typeof CheckCircle }> = {
  ok: { label: 'Looks right', color: 'var(--ok)', Icon: CheckCircle },
  work: { label: 'Needs work', color: 'var(--warn)', Icon: Warning },
  info: { label: 'For reference', color: 'var(--fg-3)', Icon: Info },
  null: { label: 'Could not check', color: 'var(--fg-3)', Icon: MinusCircle },
};
/** Item, what the profile shows, what JDD has. Inline so the layout never depends on generated CSS. */
const COLUMNS = { gridTemplateColumns: 'minmax(0,10rem) minmax(0,1fr) minmax(0,1fr)' } as const;
const NOT_RUN = { label: 'Not run yet', color: 'var(--fg-3)', Icon: MinusCircle };
const statusOf = (s: ItemStatus, ran: boolean) => (ran ? STATUS[s ?? 'null'] : NOT_RUN);


function JddValue({ value }: { value: string | string[] | null }) {
  if (value === null) {
    return <span className="badge self-start" style={{ color: 'var(--warn)', borderColor: 'rgba(200,132,42,.45)', background: 'var(--warn-glow)' }}>Missing</span>;
  }
  if (Array.isArray(value)) {
    return (
      <ul className="flex flex-col gap-0.5">
        {value.map((v, i) => <li key={i} className="text-xs leading-[1.45] text-fg2">{v}</li>)}
      </ul>
    );
  }
  return <span className="text-xs leading-[1.45] text-fg2 [overflow-wrap:anywhere]">{value}</span>;
}

export default function GbpReport({ clientSlug, site }: { clientSlug: string; site: SiteInfo }) {
  const actions = useMemo(() => gbpReportActions(fetch, clientSlug, site.slug), [clientSlug, site.slug]);
  const [preview, setPreview] = useState<GbpPreview | null>(null);
  const [run, setRun] = useState<GbpRun | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);

  // The preview only: never a call to Google.
  const loadPreview = useCallback(async () => {
    setLoading(true);
    try {
      setPreview(await actions.loadPreview());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [actions]);

  useEffect(() => { void loadPreview(); }, [loadPreview]);

  // The report itself: Generate report and Check again, and nothing else.
  const generate = useCallback(async () => {
    setRunning(true);
    try {
      setRun(await actions.generate());
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setRunning(false);
    }
  }, [actions]);

  const pin = useCallback(async (placeId: string | null) => {
    setPinError(null);
    const r = await actions.pin(placeId);
    if (!r.ok) { setPinError(r.error ?? 'Couldn’t save it.'); return; }
    setShowPin(false);
    setPinInput('');
    setRun(null);
    void loadPreview();
  }, [actions, loadPreview]);

  if (loading && !preview) {
    return (
      <div className="flex items-center gap-2 rounded-[14px] border border-rule bg-[var(--panel)] p-5 text-sm text-fg2">
        <SpinnerGap size={16} className="animate-spin" /> Loading the report…
      </div>
    );
  }
  const body = run ?? preview;
  if (!body || body.error || failed) {
    return (
      <div className="rounded-[14px] border border-rule bg-[var(--panel)] p-5 text-sm text-fg2">
        {body?.error ?? 'Couldn’t reach the console server.'}
      </div>
    );
  }

  const work = body.items.filter((i) => i.status === 'work').length;

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-[14px] border border-rule bg-[var(--panel)]">
      {/* ── header: which listing, and how sure ─────────────────────────── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rule px-4 py-3">
        <span className="font-display text-[1.02rem] font-semibold">Business Profile report</span>
        {!run ? (
          <span className="badge"><MinusCircle size={11} weight="fill" /> Not run yet</span>
        ) : !run.checked ? (
          <span className="badge"><MinusCircle size={11} weight="fill" /> Could not check</span>
        ) : !run.found ? (
          <span className="badge" style={{ color: 'var(--warn)', borderColor: 'rgba(200,132,42,.45)', background: 'var(--warn-glow)' }}>
            <Warning size={11} weight="fill" /> No listing found
          </span>
        ) : work ? (
          <span className="badge" style={{ color: 'var(--warn)', borderColor: 'rgba(200,132,42,.45)', background: 'var(--warn-glow)' }}>
            <Warning size={11} weight="fill" /> {work} {work === 1 ? 'item needs' : 'items need'} work
          </span>
        ) : (
          <span className="badge badge-ok"><CheckCircle size={11} weight="fill" /> Nothing needs work</span>
        )}
        <span className="ml-auto flex items-center gap-2">
          {!run ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void generate()} disabled={running || !body.keySet}>
              {running ? <SpinnerGap size={13} className="animate-spin" /> : <MagnifyingGlass size={13} weight="bold" />} Generate report
            </button>
          ) : (
            <button type="button" className="btn btn-xs" onClick={() => void generate()} disabled={running}>
              {running ? <SpinnerGap size={12} className="animate-spin" /> : <ArrowClockwise size={12} />} Check again
            </button>
          )}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 border-b border-rule px-4 py-2.5 text-xs text-fg2">
        {!run && preview && <p data-gbp-plan>{plannedRun(preview)}</p>}
        {run && !run.checked && <p>{run.reason}</p>}
        {run && run.checked && !run.found && (
          <p>Google has no listing for “{run.query}”. If the business has one under another name, pin it by its place ID below.</p>
        )}
        {run?.profile && (
          <p>
            Listing: <b className="text-fg">{run.profile.name ?? 'Unnamed'}</b>
            {run.profile.address && <> · {run.profile.address}</>}
            {run.pinned ? ' · pinned' : ' · best match for the business name'}
            {run.profile.mapsUri && (
              <a href={run.profile.mapsUri} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-accent">
                Open in Google Maps <ArrowSquareOut size={11} />
              </a>
            )}
          </p>
        )}
        {(!run || run.checked) && (
          <div className="flex flex-wrap items-center gap-2">
            {!showPin ? (
              <button type="button" className="btn btn-xs" onClick={() => setShowPin(true)}>
                <PushPin size={12} /> {run?.found ? 'Wrong listing? Pin another' : 'Pin a listing'}
              </button>
            ) : (
              <>
                <input
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Place ID, e.g. ChIJ…"
                  className="mono min-w-[260px] flex-1 rounded-md border border-rule bg-[var(--bg)] px-2 py-1 text-2xs"
                />
                <button type="button" className="btn btn-xs btn-primary" disabled={!pinInput.trim()} onClick={() => void pin(pinInput.trim())}>Pin</button>
                <button type="button" className="btn btn-xs" onClick={() => setShowPin(false)}>Cancel</button>
              </>
            )}
            {body.pinned && (
              <button type="button" className="btn btn-xs" onClick={() => void pin(null)}>Unpin</button>
            )}
            {pinError && <span style={{ color: 'var(--danger)' }}>{pinError}</span>}
          </div>
        )}
      </div>

      {/* ── items ─────────────────────────────────────────────────────── */}
      <div style={COLUMNS} className="grid gap-x-4 border-b border-rule px-4 py-1.5">
        <span className="meta">Item</span>
        <span className="meta">On the profile</span>
        <span className="meta">What JDD has for it</span>
      </div>
      {body.items.map((item) => {
        const st = statusOf(item.status, Boolean(run));
        return (
          <div key={item.key} style={COLUMNS} className="grid gap-x-4 border-b border-[var(--rule-weak)] px-4 py-2.5 last:border-b-0">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-fg">{item.label}</span>
              <span className="flex items-center gap-1 text-2xs" style={{ color: st.color }}>
                <st.Icon size={12} weight="fill" /> {st.label}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="whitespace-pre-line text-xs leading-[1.45] text-fg2 [overflow-wrap:anywhere]">
                {item.profile ?? 'Not read'}
              </span>
              {item.note && <span className="text-2xs leading-[1.45] text-fg3">{item.note}</span>}
            </div>
            <div className="flex min-w-0 flex-col gap-1.5">
              {item.jdd.length === 0 ? (
                <span className="text-2xs text-fg3">Nothing to add from the site.</span>
              ) : item.jdd.map((v) => (
                <div key={v.label} className="flex flex-col gap-0.5">
                  <span className="meta">{v.label}</span>
                  <JddValue value={v.value} />
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* ── what comes later, and the attribution Places requires ───────── */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule bg-[var(--surface)] px-4 py-2 text-2xs text-fg3">
        <span>Not readable yet (needs Business Profile API access): {body.later.join(', ')}.</span>
        <span className="ml-auto">Data: Google Maps</span>
      </div>
    </div>
  );
}
