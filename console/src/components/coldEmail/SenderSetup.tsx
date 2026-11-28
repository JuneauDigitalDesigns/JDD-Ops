'use client';
// Sender setup (mockup approved 2026-11-28): who it's from, the signature with the monogram, the
// three footer lines the law needs (Xander's words only; empty until he sets them, and nothing
// sends while one is empty), the flyer, and the sending limits.

import { useRef, useState } from 'react';
import { CircleNotch } from '@phosphor-icons/react';
import { renderEmail } from '@/lib/coldEmail/render';
import type { ColdSettings } from '@/lib/coldEmail/types';
import type { SetupView } from './ColdEmailsPage';

type Draft = Pick<ColdSettings, 'fromName' | 'fromEmail' | 'signature' | 'postalAddress' | 'optOutLine' | 'adLine' | 'restrictedStates'> & {
  dailyCap: string; minGapMinutes: string; repeatWarnDays: string;
};

const toDraft = (s: ColdSettings): Draft => ({
  fromName: s.fromName, fromEmail: s.fromEmail, signature: s.signature, postalAddress: s.postalAddress, optOutLine: s.optOutLine,
  adLine: s.adLine, restrictedStates: s.restrictedStates,
  dailyCap: String(s.dailyCap), minGapMinutes: String(s.minGapMinutes), repeatWarnDays: String(s.repeatWarnDays),
});

export default function SenderSetup({ setup, onSaved, onAsset, assetStamp }: { setup: SetupView; onSaved: (v: SetupView) => void; onAsset: () => void; assetStamp: number }) {
  const [d, setD] = useState<Draft>(() => toDraft(setup.settings));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(setup.settings));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/coldmail/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) });
      const v = await r.json();
      if (!r.ok) throw new Error(v.error ?? 'Couldn’t save.');
      onSaved(v as SetupView);
      setD(toDraft((v as SetupView).settings));
      setMsg({ ok: true, text: 'Saved' });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Couldn’t save.' });
    } finally {
      setBusy(false);
    }
  }

  const sigPreview = renderEmail({ body: '', signature: d.signature, footer: [], logo: setup.logo ? { cid: 'x', width: setup.logo.width && setup.logo.height ? Math.round((setup.logo.width * 44) / setup.logo.height) : 76, height: 44 } : null })
    .html.replace('cid:x', `/api/coldmail/assets/logo?v=${assetStamp}`)
    .replace('<body style="margin:0;padding:0;">', '<body style="margin:0;padding:4px 14px 12px;background:#fff;">');

  const area = 'input min-h-[52px] py-2 leading-relaxed';
  return (
    <div className="grid gap-6 lg:grid-cols-2" data-sender-setup="">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="flex flex-col gap-2.5 rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
          <h3 className="text-[15px] font-semibold">Sends from</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1"><span className="meta">Name</span><input className="input" value={d.fromName} onChange={(e) => set('fromName', e.target.value)} /></label>
            <label className="flex flex-col gap-1"><span className="meta">Address</span><input className="input" value={d.fromEmail} onChange={(e) => set('fromEmail', e.target.value)} /></label>
          </div>
          <p className="text-[12.5px] text-fg2">
            Replies go to the same address. Sent through Zoho Mail:{' '}
            {setup.smtpReady
              ? <span className="mono rounded-full px-2 text-[11px]" style={{ background: 'var(--ok-glow)', color: 'var(--ok)' }}>password set</span>
              : <span className="mono rounded-full px-2 text-[11px]" style={{ background: 'var(--danger-glow)', color: 'var(--danger)' }}>password not set</span>}
          </p>
          {!setup.smtpReady && <p className="text-2xs text-fg3">Make an app-specific password in Zoho (Security › App passwords) and add it to console/.env.local as COLD_EMAIL_SMTP_PASS, then restart the console. It’s never shown here.</p>}
        </section>

        <section className="flex flex-col gap-2">
          <label className="flex flex-col gap-1">
            <span className="meta">Signature</span>
            <textarea className={`${area} min-h-[120px]`} value={d.signature} onChange={(e) => set('signature', e.target.value)} />
          </label>
          <p className="text-2xs text-fg3">First line bold, second line grey, beside the monogram.</p>
          <iframe title="Signature preview" srcDoc={sigPreview} sandbox="" className="block h-[120px] w-full rounded-[10px] border" style={{ borderColor: '#e3e3e3', background: '#fff' }} />
          <AssetRow kind="logo" setup={setup} onAsset={onAsset} assetStamp={assetStamp} />
        </section>

        <section className="flex flex-col gap-3 border-t border-rule pt-4">
          <div>
            <h3 className="text-[15px] font-semibold">Footer lines</h3>
            <p className="text-2xs text-fg3">Required by CAN-SPAM, shown small under the signature. Your exact words. Nothing sends while one is empty.</p>
          </div>
          <label className="flex flex-col gap-1"><span className="meta">Says it’s an ad</span><textarea className={area} value={d.adLine} onChange={(e) => set('adLine', e.target.value)} placeholder="The line saying this email is an ad" /></label>
          <label className="flex flex-col gap-1"><span className="meta">Opt-out line</span><textarea className={area} value={d.optOutLine} onChange={(e) => set('optOutLine', e.target.value)} placeholder="How to stop these emails" /></label>
          <label className="flex flex-col gap-1"><span className="meta">Postal address</span><textarea className={area} value={d.postalAddress} onChange={(e) => set('postalAddress', e.target.value)} placeholder="A street address, PO box or registered mailbox" /></label>
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <section className="rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
          <h3 className="mb-2 text-[15px] font-semibold">Flyer</h3>
          <AssetRow kind="flyer" setup={setup} onAsset={onAsset} assetStamp={assetStamp} />
          <p className="mt-2 text-2xs text-fg3">Attached to every cold email.</p>
        </section>

        <section className="flex flex-col gap-3 rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
          <h3 className="text-[15px] font-semibold">Sending limits</h3>
          <Num label="Emails a day" value={d.dailyCap} onChange={(v) => set('dailyCap', v)} />
          <p className="-mt-1.5 text-2xs text-fg3">Warm-up: 5 a day in week 1, 10 in week 2, 20 in week 3, then up to 25–30. Today: {setup.sentToday} sent.</p>
          <Num label="Minutes between emails" value={d.minGapMinutes} onChange={(v) => set('minGapMinutes', v)} />
          <Num label="Warn on a repeat within (days)" value={d.repeatWarnDays} onChange={(v) => set('repeatWarnDays', v)} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span>Lead in Maine, Utah or California</span>
            <div className="inline-flex overflow-hidden rounded-[8px] border border-rule text-[12.5px]" role="group" aria-label="Maine, Utah or California">
              {(['block', 'warn'] as const).map((v) => (
                <button key={v} type="button" aria-pressed={d.restrictedStates === v} onClick={() => set('restrictedStates', v)} className="px-3 py-1" style={d.restrictedStates === v ? { background: 'var(--fg)', color: 'var(--bg)' } : undefined}>
                  {v === 'block' ? 'Block' : 'Warn, tick to send'}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="flex items-center gap-3">
          <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={() => void save()}>
            {busy && <CircleNotch size={13} className="animate-spin" />} Save sender setup
          </button>
          {msg && <span className="text-[13px]" style={{ color: msg.ok ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}

function Num({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-[13px]">
      <span>{label}</span>
      <input className="input w-[84px] text-right tabular-nums" inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ''))} />
    </label>
  );
}

function AssetRow({ kind, setup, onAsset, assetStamp }: { kind: 'flyer' | 'logo'; setup: SetupView; onAsset: () => void; assetStamp: number }) {
  const meta = kind === 'flyer' ? setup.flyer : setup.logo;
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch(`/api/coldmail/assets/${kind}`, { method: 'POST', headers: { 'x-file-name': encodeURIComponent(file.name) }, body: file });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error === 'type' ? (kind === 'flyer' ? 'Use a PNG, JPEG or PDF.' : 'Use a PNG or JPEG.') : d.error === 'size' ? 'That file is too big.' : 'Couldn’t read that file.');
      onAsset();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Couldn’t upload.');
    } finally {
      setBusy(false);
    }
  }

  const src = `/api/coldmail/assets/${kind}?v=${assetStamp}`;
  return (
    <div className="flex flex-wrap items-start gap-3">
      {meta && meta.mime !== 'application/pdf' && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={kind === 'flyer' ? 'The flyer' : 'The monogram'} className={kind === 'flyer' ? 'w-[110px] rounded-[6px] border border-rule' : 'h-[44px] rounded-[4px] border border-rule'} />
      )}
      <div className="flex min-w-0 flex-col gap-1 text-[13px]">
        {meta ? <span>{kind === 'logo' ? 'Monogram' : meta.name} · {meta.width && meta.height ? `${meta.width} × ${meta.height} · ` : ''}{Math.round(meta.size / 1024)} KB{meta.builtIn ? ' · built in' : ''}</span> : <span className="text-fg3">None yet.</span>}
        {kind === 'logo' && <span className="text-2xs text-fg3">Embedded in each email beside the signature. Put on white so dark-mode mail apps can’t hide it.</span>}
        <span className="flex items-center gap-2">
          <button type="button" className="btn btn-xs" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Replace'}</button>
          {err && <span className="text-[12px]" style={{ color: 'var(--danger)' }}>{err}</span>}
        </span>
        <input ref={input} type="file" hidden accept={kind === 'flyer' ? 'image/png,image/jpeg,application/pdf' : 'image/png,image/jpeg'} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      </div>
    </div>
  );
}
