'use client';
// The template editor (mockup approved 2026-11-28): name, which leads it fits, the subject and body
// with blanks, the field picker, a Bold button, and a live preview filled from a real lead. A blank
// that isn't a lead field stops the save; a blank the picked lead can't fill shows red.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CircleNotch, PaperPlaneTilt, TextB } from '@phosphor-icons/react';
import EmailPreview from './EmailPreview';
import { FIELDS, FIELD_GROUPS, leadValues } from '@/lib/coldEmail/fields';
import { blankLabel, blanksIn, fill, unknownBlanks } from '@/lib/coldEmail/fill';
import { FIT_LABEL, fitsLead } from '@/lib/coldEmail/guards';
import { TEMPLATE_FITS, type ColdTemplate, type TemplateFit } from '@/lib/coldEmail/types';
import type { QueuedLead } from '@/lib/leadTypes';
import type { SetupView } from './ColdEmailsPage';

export default function TemplateEditor({
  template, setup, assetStamp, onSaved, onBack,
}: {
  template: ColdTemplate | null;
  setup: SetupView;
  assetStamp: number;
  onSaved: (t: ColdTemplate) => Promise<void>;
  onBack: () => void;
}) {
  const [name, setName] = useState(template?.name ?? '');
  const [fit, setFit] = useState<TemplateFit>(template?.fit ?? 'any');
  const [subject, setSubject] = useState(template?.subject ?? '');
  const [body, setBody] = useState(template?.body ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [leads, setLeads] = useState<QueuedLead[]>([]);
  const [leadId, setLeadId] = useState<string>('');
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const lastFocus = useRef<'subject' | 'body'>('body');

  useEffect(() => {
    fetch('/api/leads', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { leads?: QueuedLead[] }) => {
        const list = (d.leads ?? []).filter((l) => l.stage !== 'client' && l.stage !== 'lost');
        setLeads(list);
        // Start the preview on a lead this template fits, so it opens showing a real email.
        const first = list.find((l) => fitsLead(template?.fit ?? 'any', l) && l.email) ?? list[0];
        if (first) setLeadId(first.id);
      })
      .catch(() => setLeads([]));
  }, [template?.fit]);

  const lead = leads.find((l) => l.id === leadId) ?? null;
  const values = useMemo(() => (lead ? leadValues(lead) : {}), [lead]);
  const filledSubject = fill(subject, values);
  const filledBody = fill(body, values);
  const missing = [...filledSubject.missing, ...filledBody.missing].filter((k, i, a) => a.indexOf(k) === i);
  const unknown = [...unknownBlanks(subject), ...unknownBlanks(body)];
  const dirty = !template || name !== template.name || fit !== template.fit || subject !== template.subject || body !== template.body;

  /** Put text at the cursor of the field last focused (subject or body), keeping the cursor after it. */
  function insert(text: string) {
    const which = lastFocus.current;
    const el = which === 'subject' ? subjectRef.current : bodyRef.current;
    const value = which === 'subject' ? subject : body;
    const set = which === 'subject' ? setSubject : setBody;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    set(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + text.length, start + text.length); });
  }
  function bold() {
    const el = bodyRef.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    if (a === b) return;
    setBody(body.slice(0, a) + `**${body.slice(a, b)}**` + body.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a, b + 4); });
  }

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      const r = await fetch(template ? `/api/coldmail/templates/${encodeURIComponent(template.id)}` : '/api/coldmail/templates', {
        method: template ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, fit, subject, body }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? 'Couldn’t save.');
      setSaved(`Saved as version ${d.template.version}`);
      await onSaved(d.template);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save.');
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    setTestMsg(null);
    try {
      const r = await fetch('/api/coldmail/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject: filledSubject.text, body: filledBody.text }) });
      const d = await r.json();
      setTestMsg(r.ok ? `Test sent to ${d.to}` : d.error ?? 'Not sent.');
    } catch {
      setTestMsg('Couldn’t reach the console. Nothing was sent.');
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4" data-template-editor="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn btn-xs" onClick={onBack}><ArrowLeft size={12} /> Templates</button>
        <div className="flex flex-wrap items-center gap-2">
          {template && <span className="text-[12px] text-fg3">Version {template.version} · edited {new Date(template.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>}
          {saved && !dirty && <span className="text-[12px]" style={{ color: 'var(--ok)' }}>{saved}</span>}
          <button type="button" className="btn btn-sm btn-primary" disabled={busy || !dirty || unknown.length > 0} onClick={() => void save()}>
            {busy && <CircleNotch size={13} className="animate-spin" />} Save
          </button>
        </div>
      </div>
      {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1"><span className="meta">Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
            <div className="flex flex-col gap-1">
              <span className="meta">Fits</span>
              <div className="inline-flex self-start overflow-hidden rounded-[8px] border border-rule text-[12.5px]" role="group" aria-label="Which leads it fits">
                {TEMPLATE_FITS.map((f) => (
                  <button key={f} type="button" aria-pressed={fit === f} onClick={() => setFit(f)} className="border-r px-3 py-1.5 last:border-r-0" style={{ borderColor: 'var(--rule)', ...(fit === f ? { background: 'var(--fg)', color: 'var(--bg)' } : {}) }}>
                    {FIT_LABEL[f]}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <label className="flex flex-col gap-1">
            <span className="meta">Subject</span>
            <input ref={subjectRef} className="input" value={subject} onFocus={() => { lastFocus.current = 'subject'; }} onChange={(e) => setSubject(e.target.value)} />
          </label>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <span className="meta">Body <span className="normal-case tracking-normal text-fg3">· a blank line starts a paragraph · click a field to drop it in</span></span>
              <button type="button" className="btn btn-xs" onClick={bold} aria-label="Bold the selected words"><TextB size={13} weight="bold" /> Bold</button>
            </div>
            <textarea ref={bodyRef} className="input min-h-[380px] py-2 leading-relaxed" value={body} onFocus={() => { lastFocus.current = 'body'; }} onChange={(e) => setBody(e.target.value)} />
          </div>
          {unknown.length > 0
            ? <p className="text-[12.5px]" style={{ color: 'var(--danger)' }}>Not a lead field: {unknown.join(', ')}. Pick blanks from the list. Save stays off until it’s fixed.</p>
            : <p className="text-[12.5px]" style={{ color: 'var(--ok)' }}>✓ Every blank is a lead field</p>}

          <div className="rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
            <p className="meta mb-2">Lead fields</p>
            <div className="flex flex-col gap-2.5">
              {FIELD_GROUPS.map((g) => (
                <div key={g}>
                  <p className="mono mb-1 text-[10.5px] uppercase tracking-[0.12em] text-fg3">{g}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {FIELDS.filter((f) => f.group === g).map((f) => (
                      <button key={f.key} type="button" onClick={() => insert(`{{${f.key}}}`)} className="inline-flex items-center gap-1.5 rounded-[7px] border border-rule px-2 py-[3px] text-[12.5px] hover:border-[var(--accent)]" style={{ background: 'var(--bg)' }}>
                        {f.label} <code className="mono text-[10.5px]" style={{ color: 'var(--accent)' }}>{f.key}</code>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {template?.history && template.history.length > 0 && (
            <details className="rounded-[10px] border border-rule p-3.5">
              <summary className="cursor-pointer text-[13px]">History ({template.history.length} earlier versions)</summary>
              <ul className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
                {template.history.map((h) => (
                  <li key={h.version} className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <span>Version {h.version} · {new Date(h.savedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} · <span className="text-fg3">{h.subject}</span></span>
                    <button type="button" className="btn btn-xs" onClick={() => { setSubject(h.subject); setBody(h.body); }}>Load into the editor</button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-2xs text-fg3">Loading puts it in the fields above. Nothing changes until you Save.</p>
            </details>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="meta">Live preview</span>
            <select className="input max-w-[260px]" value={leadId} onChange={(e) => setLeadId(e.target.value)} aria-label="Preview with this lead">
              {leads.length === 0 && <option value="">No leads to preview with</option>}
              {leads.map((l) => <option key={l.id} value={l.id}>{l.businessName}{fitsLead(fit, l) ? '' : ' (doesn’t fit)'}</option>)}
            </select>
          </div>
          {lead && missing.length > 0 && (
            <div className="rounded-[10px] border px-3 py-2 text-[12.5px]" style={{ borderColor: 'var(--danger)', background: 'var(--danger-glow)' }}>
              <b>{lead.businessName} can’t fill {missing.length === 1 ? '1 blank' : `${missing.length} blanks`}:</b> {missing.map(blankLabel).join(', ')}.
            </div>
          )}
          {lead && !fitsLead(fit, lead) && (
            <div className="rounded-[10px] border px-3 py-2 text-[12.5px]" style={{ borderColor: 'var(--warn)', background: 'var(--warn-glow)' }}>
              This template doesn’t fit {lead.businessName}: {fit === 'no-website' ? 'the card has a website' : 'the card has no website'}.
            </div>
          )}
          <EmailPreview subject={filledSubject.text} body={filledBody.text} settings={setup.settings} flyer={setup.flyer} logo={setup.logo} to={lead?.email ?? undefined} assetStamp={assetStamp} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-sm" disabled={!setup.smtpReady || missing.length > 0 || testing || !lead} onClick={() => void sendTest()}>
              {testing ? <CircleNotch size={13} className="animate-spin" /> : <PaperPlaneTilt size={13} />} Send me a test
            </button>
            <span className="text-2xs text-fg3">
              {!setup.smtpReady ? 'Needs the Zoho app password first.' : `Goes to ${setup.settings.fromEmail} only, filled from this lead.`}
            </span>
          </div>
          {testMsg && <p className="text-[12.5px]">{testMsg}</p>}
        </div>
      </div>
    </div>
  );
}
