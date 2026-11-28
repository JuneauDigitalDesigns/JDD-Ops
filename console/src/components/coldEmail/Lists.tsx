'use client';
// Cold emails › Opt-outs and Sent (mockups approved 2026-11-28).

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import type { ColdSend, Suppression } from '@/lib/coldEmail/types';

const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const stamp = (ms: number) => {
  const d = new Date(ms);
  return d.toDateString() === new Date().toDateString()
    ? `Today ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
    : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

const ERROR_TEXT: Record<string, string> = {
  EAUTH: 'Zoho refused the login. Check the app password.',
  ECONNECTION: 'Couldn’t reach Zoho.',
  ETIMEDOUT: 'Couldn’t reach Zoho.',
  ESOCKET: 'Couldn’t reach Zoho.',
  EENVELOPE: 'Zoho refused the address.',
  EMESSAGE: 'Zoho refused the message.',
};

const shell = 'overflow-x-auto rounded-[10px] border border-rule';
const th = 'px-3 py-2 text-left text-[12px] font-medium text-fg3';
const td = 'px-3 py-2.5 align-top';

export function OptOuts() {
  const [entries, setEntries] = useState<Suppression[] | null>(null);
  const [add, setAdd] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch('/api/coldmail/suppression', { cache: 'no-store' });
    const d = await r.json();
    if (r.ok) setEntries(d.entries); else setError(d.error);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function call(method: 'POST' | 'DELETE', body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch('/api/coldmail/suppression', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? 'Couldn’t save.');
      setEntries(d.entries);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3" data-optouts="">
      <p className="max-w-[70ch] text-[13px] text-fg2">Everyone who asked not to be emailed. Every send checks this list on the server, so an address here can’t be emailed from any card. Add @ and a domain to stop a whole business.</p>
      <form className="flex flex-wrap items-center gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call('POST', { entry: add })) setAdd(''); }}>
        <input className="input max-w-[320px]" value={add} onChange={(e) => setAdd(e.target.value)} placeholder="name@business.com or @business.com" aria-label="Address or domain to opt out" />
        <button type="submit" className="btn btn-sm" disabled={busy || !add.trim()}>Add</button>
      </form>
      {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className={shell} style={{ background: 'var(--panel)' }}>
        <table className="w-full min-w-[600px] border-collapse text-[13.5px]">
          <thead style={{ background: 'var(--panel-2)' }}><tr><th className={th}>Address</th><th className={th}>Opted out</th><th className={th}>Lead</th><th className={th}>How</th><th className={th} /></tr></thead>
          <tbody>
            {entries === null && <tr><td colSpan={5} className={`${td} text-fg3`}>Loading…</td></tr>}
            {entries?.length === 0 && <tr><td colSpan={5} className={`${td} py-6 text-center text-fg3`}>Nobody has opted out.</td></tr>}
            {entries?.map((s) => (
              <tr key={s.entry} className="border-t" style={{ borderColor: 'var(--rule-weak)' }}>
                <td className={`${td} break-all`}>{s.entry}{s.entry.startsWith('@') && <span className="mono ml-2 rounded-full px-2 text-[11px]" style={{ background: 'var(--surface-2)' }}>whole domain</span>}</td>
                <td className={`${td} tabular-nums`}>{day(s.at)}</td>
                <td className={td}>{s.leadId ? <Link className="underline" href={`/leads?open=${encodeURIComponent(s.leadId)}`}>{s.business ?? 'Open lead'}</Link> : <span className="text-fg3">—</span>}</td>
                <td className={td}>{s.how === 'card' ? 'Marked from the lead card' : 'Added here'}</td>
                <td className={`${td} text-right`}>
                  {confirm === s.entry ? (
                    <span className="inline-flex flex-wrap items-center justify-end gap-1.5 text-[12.5px]">
                      They could be emailed again.
                      <button type="button" className="btn btn-xs btn-danger" disabled={busy} onClick={async () => { if (await call('DELETE', { entry: s.entry, confirm: true })) setConfirm(null); }}>Remove</button>
                      <button type="button" className="btn btn-xs" onClick={() => setConfirm(null)}>Keep</button>
                    </span>
                  ) : (
                    <button type="button" className="btn btn-xs" onClick={() => setConfirm(s.entry)}>Remove…</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SentLog() {
  const [data, setData] = useState<{ sends: ColdSend[]; sentToday: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/coldmail/sent', { cache: 'no-store' })
      .then(async (r) => { const d = await r.json(); if (r.ok) setData(d); else setError(d.error); })
      .catch(() => setError('Couldn’t load the sent list.'));
  }, []);

  return (
    <div className="flex flex-col gap-3" data-sentlog="">
      {data && <p className="text-[13px] text-fg2">{data.sentToday} sent today. Subjects and template versions are kept; bodies aren’t.</p>}
      {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className={shell} style={{ background: 'var(--panel)' }}>
        <table className="w-full min-w-[720px] border-collapse text-[13.5px]">
          <thead style={{ background: 'var(--panel-2)' }}><tr><th className={th}>When</th><th className={th}>Lead</th><th className={th}>To</th><th className={th}>Template</th><th className={th}>Status</th></tr></thead>
          <tbody>
            {!data && !error && <tr><td colSpan={5} className={`${td} text-fg3`}>Loading…</td></tr>}
            {data?.sends.length === 0 && <tr><td colSpan={5} className={`${td} py-6 text-center text-fg3`}>No cold emails sent yet.</td></tr>}
            {data?.sends.map((s) => (
              <tr key={s.id} className="border-t" style={{ borderColor: 'var(--rule-weak)' }}>
                <td className={`${td} whitespace-nowrap tabular-nums`}>{stamp(s.at)}</td>
                <td className={td}><Link className="font-semibold underline-offset-2 hover:underline" href={`/leads?open=${encodeURIComponent(s.leadId)}`}>{s.business}</Link></td>
                <td className={`${td} break-all`}>{s.to}</td>
                <td className={td}>{s.templateName}<span className="block text-[11.5px] text-fg3">{s.subject}</span></td>
                <td className={td}>
                  {s.status === 'sent'
                    ? <span className="mono rounded-full px-2 py-[2px] text-[11px]" style={{ background: 'var(--ok-glow)', color: 'var(--ok)' }}>Sent</span>
                    : <><span className="mono rounded-full px-2 py-[2px] text-[11px]" style={{ background: 'var(--danger-glow)', color: 'var(--danger)' }}>Not sent</span><span className="block text-[11.5px] text-fg3">{ERROR_TEXT[s.error ?? ''] ?? 'The email didn’t go out.'}</span></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
