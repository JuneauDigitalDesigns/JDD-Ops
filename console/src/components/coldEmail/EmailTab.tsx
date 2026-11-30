'use client';
// The lead card's Email tab (mockups approved 2026-11-28): the address checks, every cold email
// sent to this lead, and Write cold email → pick a template → review and send. One email per click,
// never a batch. The checklist here and the send route run the same checks (lib/coldEmail/guards.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CircleNotch, EnvelopeSimple, PaperPlaneTilt } from '@phosphor-icons/react';
import ChecksList from './ChecksList';
import EmailPreview from './EmailPreview';
import { fieldByKey, leadValues } from '@/lib/coldEmail/fields';
import { blanksIn, fill } from '@/lib/coldEmail/fill';
import { FIT_LABEL, fitsLead, sendChecks } from '@/lib/coldEmail/guards';
import type { ColdAssetMeta, ColdSend, ColdSettings, ColdTemplate } from '@/lib/coldEmail/types';
import type { QueuedLead } from '@/lib/leadTypes';

interface Ctx {
  to: string;
  mx: boolean | null;
  suppressed: boolean;
  sends: ColdSend[];
  lastToLeadAt: number | null;
  sentToday: number;
  lastSentAt: number | null;
  settings: ColdSettings;
  hasFlyer: boolean;
  smtpReady: boolean;
  mockupLink: string | null;
  templates: ColdTemplate[];
}
interface Assets { flyer: ColdAssetMeta | null; logo: ColdAssetMeta | null }

const when = (ms: number) => {
  const d = new Date(ms);
  const today = new Date();
  const same = d.toDateString() === today.toDateString();
  return same
    ? `Today ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

const pill = (tone: 'ok' | 'bad' | 'warn' | 'mute') => ({
  ok: { background: 'var(--ok-glow)', color: 'var(--ok)' },
  bad: { background: 'var(--danger-glow)', color: 'var(--danger)' },
  warn: { background: 'var(--warn-glow)', color: 'var(--warn)' },
  mute: { background: 'var(--surface-2)', color: 'var(--fg-2)' },
}[tone]);

function Pill({ tone, children }: { tone: 'ok' | 'bad' | 'warn' | 'mute'; children: React.ReactNode }) {
  return <span className="mono inline-flex items-center gap-1 rounded-full px-2 py-[2px] text-[11px]" style={pill(tone)}>{children}</span>;
}

export default function EmailTab({ lead, onLeadChanged }: { lead: QueuedLead; onLeadChanged: (lead: QueuedLead) => void }) {
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [assets, setAssets] = useState<Assets>({ flyer: null, logo: null });
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'home' | 'pick' | 'review'>('home');
  const [template, setTemplate] = useState<ColdTemplate | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [optBusy, setOptBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [c, s] = await Promise.all([
        fetch(`/api/coldmail/lead/${encodeURIComponent(lead.id)}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/coldmail/settings', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      if (c.error) throw new Error(c.error);
      setCtx(c as Ctx);
      setAssets({ flyer: s.flyer ?? null, logo: s.logo ?? null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t load the email details.');
    }
  }, [lead.id]);
  // Reload when the card's email changes, so the checks are about the address on the card.
  useEffect(() => { void load(); }, [load, lead.email]);

  async function optOut() {
    if (!ctx?.to) return;
    setOptBusy(true);
    try {
      const r = await fetch('/api/coldmail/suppression', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entry: ctx.to, leadId: lead.id }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? 'Couldn’t save the opt-out.');
      setToast(`${ctx.to} opted out`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save the opt-out.');
    } finally {
      setOptBusy(false);
    }
  }

  if (error && !ctx) return <p className="text-sm text-fg2">{error} <button type="button" className="btn btn-xs ml-2" onClick={() => void load()}>Try again</button></p>;
  if (!ctx) return <p className="flex items-center gap-2 text-sm text-fg3"><CircleNotch size={14} className="animate-spin" /> Loading…</p>;

  if (step === 'pick') {
    return <PickTemplate lead={lead} ctx={ctx} onBack={() => setStep('home')} onPick={(t) => { setTemplate(t); setStep('review'); }} />;
  }
  if (step === 'review' && template) {
    return (
      <Review
        lead={lead}
        ctx={ctx}
        assets={assets}
        template={template}
        onBack={() => setStep('pick')}
        onCancel={() => setStep('home')}
        onSent={(updated, msg) => { if (updated) onLeadChanged(updated); setToast(msg); setStep('home'); void load(); }}
        onRefresh={load}
        onLead={onLeadChanged}
      />
    );
  }

  const delivered = ctx.sends.filter((s) => s.status === 'sent');
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]" data-email-tab="">
      <div className="flex min-w-0 flex-col gap-4">
        {toast && <div className="self-start rounded-[10px] px-3.5 py-2 text-[13px]" style={{ background: 'var(--fg)', color: 'var(--bg)' }}>✓ {toast}</div>}
        {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}
        <div className="flex flex-col gap-2.5 rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="meta mb-0.5">Sends to</p>
              {ctx.to ? <b className="break-all text-[15px]">{ctx.to}</b> : <span className="text-[13px] text-fg2">No email on file. Add one on the Overview tab.</span>}
            </div>
            <button type="button" className="btn btn-sm btn-accent" disabled={!ctx.to || ctx.suppressed} onClick={() => setStep('pick')}>
              <EnvelopeSimple size={14} /> Write cold email
            </button>
          </div>
          {ctx.to && (
            <div className="flex flex-wrap gap-1.5">
              {ctx.mx === true && <Pill tone="ok">✓ Domain accepts mail</Pill>}
              {ctx.mx === false && <Pill tone="bad">Domain doesn’t take email</Pill>}
              {ctx.mx === null && <Pill tone="warn">Couldn’t check the domain</Pill>}
              {ctx.suppressed ? <Pill tone="bad">Opted out</Pill> : <Pill tone="ok">✓ Not opted out</Pill>}
              {delivered.length ? <Pill tone="warn">Emailed {when(delivered[0].at)}</Pill> : <Pill tone="ok">✓ Never emailed</Pill>}
            </div>
          )}
        </div>

        <section>
          <p className="meta mb-1.5">Emails sent</p>
          {ctx.sends.length === 0 ? (
            <div className="rounded-[10px] border border-rule px-3.5 py-6 text-center text-[13px] text-fg3">No emails sent to this lead yet.</div>
          ) : (
            <ul className="m-0 flex list-none flex-col overflow-hidden rounded-[10px] border border-rule p-0">
              {ctx.sends.map((s) => (
                <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 border-b px-3 py-2.5 text-[13px] last:border-b-0" style={{ borderColor: 'var(--rule-weak)' }}>
                  <span className="min-w-0">
                    <b className="block">{s.subject}</b>
                    <span className="text-[12px] text-fg3">{s.templateName} · version {s.templateVersion}{s.status === 'failed' && s.error ? ` · ${s.error}` : ''}</span>
                  </span>
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <span className="mono text-[11.5px] text-fg3">{when(s.at)}</span>
                    {s.status === 'sent' ? <Pill tone="ok">Sent</Pill> : <Pill tone="bad">Not sent</Pill>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {ctx.to && !ctx.suppressed && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-fg3">
            <span>They replied asking not to be emailed?</span>
            <button type="button" className="btn btn-xs" disabled={optBusy} onClick={() => void optOut()}>Mark as opted out</button>
          </div>
        )}
        {ctx.suppressed && (
          <p className="rounded-[10px] border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--danger)', background: 'var(--danger-glow)' }}>
            This address can’t be emailed from any card. Undo it from <Link href="/leads/emails?tab=optouts" className="underline">Cold emails › Opt-outs</Link>.
          </p>
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <div className="rounded-[10px] border border-rule p-3.5">
          <p className="meta mb-1">Today’s sending</p>
          <div className="font-display text-[30px] font-bold leading-none tabular-nums">
            {ctx.sentToday} <span className="text-[18px] text-fg3">of {ctx.settings.dailyCap}</span>
          </div>
          <p className="mt-1.5 text-2xs text-fg3">{ctx.lastSentAt ? `Last one ${when(ctx.lastSentAt).replace('Today ', 'at ')}.` : 'Nothing sent yet today.'}</p>
        </div>
        <OnFile lead={lead} mockupLink={ctx.mockupLink} />
        <Link href="/leads/emails" className="text-[12.5px] text-fg2 underline underline-offset-2">Templates and sender setup</Link>
      </div>
    </div>
  );
}

function OnFile({ lead, mockupLink }: { lead: QueuedLead; mockupLink: string | null }) {
  const v = leadValues(lead, { mockupLink });
  const rows = ['firstName', 'businessName', 'websiteObservations', 'personalNote'];
  return (
    <div className="rounded-[10px] border border-rule p-3.5">
      <p className="meta mb-1.5">On file for the blanks</p>
      <dl className="m-0 grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5 text-[12.5px]">
        {rows.map((k) => (
          <div key={k} className="contents">
            <dt className="text-fg3">{fieldByKey(k)?.label}</dt>
            <dd className="m-0 min-w-0 truncate" style={v[k] ? undefined : { color: 'var(--fg-3)' }}>{v[k] ?? 'empty'}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PickTemplate({ lead, ctx, onBack, onPick }: { lead: QueuedLead; ctx: Ctx; onBack: () => void; onPick: (t: ColdTemplate) => void }) {
  const values = leadValues(lead, { mockupLink: ctx.mockupLink });
  // Fitting templates first; a template that would say something untrue about the lead goes last.
  const list = [...ctx.templates].sort((a, b) => Number(fitsLead(b.fit, lead)) - Number(fitsLead(a.fit, lead)));
  return (
    <div className="flex flex-col gap-3" data-email-pick="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Steps at={1} />
        <button type="button" className="btn btn-xs" onClick={onBack}><ArrowLeft size={12} /> Cancel</button>
      </div>
      {list.length === 0 && <p className="text-[13px] text-fg2">No templates yet. <Link className="underline" href="/leads/emails">Make one</Link>.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {list.map((t) => {
          const fits = fitsLead(t.fit, lead);
          const subject = fill(t.subject, values).text;
          const missing = [...blanksIn(t.subject), ...blanksIn(t.body)].filter((k, i, a) => a.indexOf(k) === i && !values[k]);
          return (
            <button
              key={t.id}
              type="button"
              data-template={t.id}
              onClick={() => onPick(t)}
              className="flex flex-col gap-2 rounded-[10px] border p-3.5 text-left transition-colors hover:border-[var(--accent)]"
              style={{ borderColor: 'var(--rule)', background: 'var(--panel)', opacity: fits ? 1 : 0.62 }}
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-[14px]">{t.name}</b>
                {fits ? <Pill tone="ok">✓ Fits: {FIT_LABEL[t.fit].toLowerCase()}</Pill> : <Pill tone="bad">Doesn’t fit: {lead.websiteUrl ? 'website on file' : 'no website on file'}</Pill>}
              </span>
              <span className="text-[13px] text-fg2">{subject.replace(/\{\{\s*(\w+)\s*\}\}/g, (_m, k: string) => `[${fieldByKey(k)?.label ?? k}]`)}</span>
              <span className="flex flex-wrap gap-1.5">
                {missing.length === 0 ? <Pill tone="ok">All blanks filled</Pill> : (
                  <Pill tone={missing.every((k) => fieldByKey(k)?.writeIn) ? 'warn' : 'bad'}>
                    {missing.length === 1 ? '1 blank' : `${missing.length} blanks`} to fill: {missing.map((k) => fieldByKey(k)?.label ?? k).join(', ')}
                  </Pill>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Steps({ at, templateName }: { at: 1 | 2; templateName?: string }) {
  const dot = (n: number) => (
    <span className="mono grid h-[18px] w-[18px] place-items-center rounded-full text-[10.5px]" style={at === n ? { background: 'var(--accent-2)', color: '#fff' } : { background: 'var(--surface-2)' }}>{n}</span>
  );
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-fg3">
      {dot(1)} <span className={at === 1 ? 'font-semibold text-fg' : ''}>{at === 2 && templateName ? templateName : 'Pick a template'}</span>
      <span>›</span>
      {dot(2)} <span className={at === 2 ? 'font-semibold text-fg' : ''}>Review and send</span>
    </div>
  );
}

function Review({
  lead, ctx, assets, template, onBack, onCancel, onSent, onRefresh, onLead,
}: {
  lead: QueuedLead; ctx: Ctx; assets: Assets; template: ColdTemplate;
  onBack: () => void; onCancel: () => void; onSent: (lead: QueuedLead | null, msg: string) => void; onRefresh: () => Promise<void>;
  onLead: (lead: QueuedLead) => void;
}) {
  const values = useMemo(() => leadValues(lead, { mockupLink: ctx.mockupLink }), [lead, ctx.mockupLink]);
  // Blanks the operator writes per lead, still empty on the card: offered as boxes, saved to the card on send.
  const writeIns = useMemo(
    () => [...blanksIn(template.subject), ...blanksIn(template.body)].filter((k, i, a) => a.indexOf(k) === i && !values[k] && fieldByKey(k)?.writeIn),
    [template, values],
  );
  const [subject, setSubject] = useState(() => fill(template.subject, values).text);
  const [body, setBody] = useState(() => fill(template.body, values).text);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [override, setOverride] = useState(false);
  // A one-email-only replacement for the default flyer (Xander's request, 2026-11-30): never
  // saved, never touches Sender setup's default, and cleared the moment this card is closed.
  const [flyerOverride, setFlyerOverride] = useState<File | null>(null);
  const [flyerError, setFlyerError] = useState<string | null>(null);
  const flyerInput = useRef<HTMLInputElement>(null);
  const [moveStage, setMoveStage] = useState(lead.stage === 'new');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverChecks, setServerChecks] = useState<ReturnType<typeof sendChecks>['checks'] | null>(null);
  const [key] = useState(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`));

  const finalSubject = fill(subject, notes).text;
  const finalBody = fill(body, notes).text;
  const { checks, ok } = sendChecks({
    lead, to: ctx.to, subject: finalSubject, body: finalBody, fit: template.fit, settings: ctx.settings, hasFlyer: ctx.hasFlyer || Boolean(flyerOverride),
    smtpReady: ctx.smtpReady, suppressed: ctx.suppressed, mx: ctx.mx, sentToday: ctx.sentToday, lastSentAt: ctx.lastSentAt,
    lastToLeadAt: ctx.lastToLeadAt, overrideRestricted: override, now: Date.now(),
  });
  const stateCheck = checks.find((c) => c.id === 'state');

  function pickFlyer(file: File) {
    setFlyerError(null);
    if (!/^(image\/png|image\/jpeg|application\/pdf)$/.test(file.type)) {
      setFlyerError('Use a PNG, JPEG or PDF.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFlyerError('That file is too big (5 MB at most).');
      return;
    }
    setFlyerOverride(file);
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const commonFields = {
        leadId: lead.id, templateId: template.id, templateVersion: template.version, to: ctx.to,
        subject: finalSubject, body: finalBody, idempotencyKey: key,
        overrideRestricted: override, moveToContacted: moveStage,
      };
      const notesObj = Object.fromEntries(writeIns.map((k) => [k, notes[k] ?? '']));
      let r: Response;
      if (flyerOverride) {
        const form = new FormData();
        for (const [k, v] of Object.entries(commonFields)) form.set(k, String(v));
        form.set('notes', JSON.stringify(notesObj));
        form.set('attachment', flyerOverride, flyerOverride.name);
        r = await fetch('/api/coldmail/send', { method: 'POST', body: form });
      } else {
        r = await fetch('/api/coldmail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...commonFields, notes: notesObj }),
        });
      }
      const d = await r.json();
      if (!r.ok) {
        setError(d.error ?? 'Not sent.');
        if (d.checks) setServerChecks(d.checks);
        // Notes typed here were saved to the card even though the email didn't go.
        if (d.lead) onLead(d.lead);
        await onRefresh();
        return;
      }
      onSent(d.lead ?? null, `Sent to ${ctx.to}${moveStage ? ' · moved to Contacted' : ''}`);
    } catch {
      setError('Couldn’t reach the console. Nothing was sent.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3" data-email-review="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="text-left" onClick={onBack}><Steps at={2} templateName={template.name} /></button>
        <button type="button" className="btn btn-xs" onClick={onCancel}><ArrowLeft size={12} /> Cancel</button>
      </div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="inline-flex self-start overflow-hidden rounded-[7px] border border-rule text-[12.5px]" role="group" aria-label="Edit or preview">
            {(['edit', 'preview'] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="px-3 py-1" style={view === v ? { background: 'var(--fg)', color: 'var(--bg)' } : undefined}>
                {v === 'edit' ? 'Edit' : 'Preview as they’ll see it'}
              </button>
            ))}
          </div>
          {view === 'edit' ? (
            <>
              <dl className="m-0 grid grid-cols-[72px_1fr] gap-x-3 gap-y-1.5 text-[13px]">
                <dt className="text-fg3">To</dt><dd className="m-0 break-all font-semibold">{ctx.to}</dd>
                <dt className="text-fg3">From</dt><dd className="m-0 break-all">{ctx.settings.fromName} &lt;{ctx.settings.fromEmail}&gt;</dd>
                <dt className="text-fg3">Attached</dt>
                <dd className="m-0 flex flex-wrap items-center gap-2">
                  <span>
                    {flyerOverride ? `${flyerOverride.name} · ${Math.round(flyerOverride.size / 1024)} KB`
                      : assets.flyer ? `${assets.flyer.name} · ${Math.round(assets.flyer.size / 1024)} KB` : 'No flyer'}
                  </span>
                  <button type="button" className="btn btn-xs" onClick={() => flyerInput.current?.click()}>Choose file</button>
                  {flyerOverride && <button type="button" className="btn btn-xs" onClick={() => { setFlyerOverride(null); setFlyerError(null); }}>Use default flyer</button>}
                  <input
                    ref={flyerInput} type="file" hidden accept="image/png,image/jpeg,application/pdf"
                    onChange={(e) => { const file = e.target.files?.[0]; if (file) pickFlyer(file); e.target.value = ''; }}
                  />
                </dd>
                {flyerOverride && <dd className="col-start-2 m-0 text-2xs text-fg3">For this email only — the flyer in Sender setup is unchanged.</dd>}
                {flyerError && <dd className="col-start-2 m-0 text-2xs" style={{ color: 'var(--danger)' }}>{flyerError}</dd>}
              </dl>
              <label className="flex flex-col gap-1">
                <span className="meta">Subject</span>
                <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="meta">Body <span className="normal-case tracking-normal text-fg3">edits apply to this email only · **bold**</span></span>
                <textarea className="input min-h-[320px] py-2 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} />
              </label>
              {writeIns.map((k) => (
                <label key={k} className="flex flex-col gap-1">
                  <span className="meta">{fieldByKey(k)?.label} <span className="normal-case tracking-normal" style={{ color: notes[k]?.trim() ? 'var(--ok)' : 'var(--danger)' }}>{notes[k]?.trim() ? 'filled' : 'needed'}</span></span>
                  <textarea className="input min-h-[64px] py-2" value={notes[k] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [k]: e.target.value }))} />
                  <span className="text-2xs text-fg3">Saved to the lead card when you send.</span>
                </label>
              ))}
              <p className="text-2xs text-fg3">The signature, the monogram and the footer lines are added below “Regards,” from Sender setup.</p>
            </>
          ) : (
            <EmailPreview
              subject={finalSubject} body={finalBody} settings={ctx.settings}
              flyer={flyerOverride ? { kind: 'flyer', name: flyerOverride.name, size: flyerOverride.size, mime: flyerOverride.type, sha256: '', updatedAt: 0, builtIn: false } : assets.flyer}
              logo={assets.logo} to={ctx.to}
            />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {stateCheck && !stateCheck.ok && ctx.settings.restrictedStates === 'warn' && (
            <label className="flex items-center gap-2 rounded-[10px] border px-3 py-2 text-[13px]" style={{ borderColor: 'var(--danger)', background: 'var(--danger-glow)' }}>
              <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} /> Send anyway
            </label>
          )}
          <ChecksList checks={serverChecks ?? checks} />
          {lead.stage === 'new' && (
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={moveStage} onChange={(e) => setMoveStage(e.target.checked)} /> Move to Contacted after sending
            </label>
          )}
          {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}
          <button type="button" className="btn btn-accent min-h-[42px] w-full" disabled={!ok || busy} onClick={() => void send()} data-send="">
            {busy ? <CircleNotch size={14} className="animate-spin" /> : <PaperPlaneTilt size={14} />}
            {ok ? `Send to ${ctx.to}` : 'Fix the red items to send'}
          </button>
          <p className="text-center text-2xs text-fg3">Sends one email, once. Nothing goes out until you click.</p>
        </div>
      </div>
    </div>
  );
}
