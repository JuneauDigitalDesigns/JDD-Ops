'use client';
// The Cold emails page (mockups approved 2026-11-28): Templates, the template editor, Sender setup,
// Opt-outs and Sent. The tab and the template being edited ride on the URL (?tab=, ?id=).

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus } from '@phosphor-icons/react';
import PageHeader from '@/components/shell/PageHeader';
import TemplateEditor from './TemplateEditor';
import SenderSetup from './SenderSetup';
import { OptOuts, SentLog } from './Lists';
import { blanksIn } from '@/lib/coldEmail/fill';
import { FIT_LABEL } from '@/lib/coldEmail/guards';
import type { ColdAssetMeta, ColdSettings, ColdTemplate } from '@/lib/coldEmail/types';

export type Tab = 'templates' | 'editor' | 'sender' | 'optouts' | 'sent';
export interface SetupView {
  settings: ColdSettings;
  flyer: ColdAssetMeta | null;
  logo: ColdAssetMeta | null;
  smtpReady: boolean;
  sentToday: number;
  lastSentAt: number | null;
}

const TABS: { id: Exclude<Tab, 'editor'>; label: string }[] = [
  { id: 'templates', label: 'Templates' },
  { id: 'sender', label: 'Sender setup' },
  { id: 'optouts', label: 'Opt-outs' },
  { id: 'sent', label: 'Sent' },
];

export default function ColdEmailsPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'templates';
  const id = params.get('id');
  const go = useCallback((t: Tab, tid?: string) => router.push(`/leads/emails?tab=${t}${tid ? `&id=${encodeURIComponent(tid)}` : ''}`), [router]);

  const [setup, setSetup] = useState<SetupView | null>(null);
  const [templates, setTemplates] = useState<ColdTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [assetStamp, setAssetStamp] = useState(0);

  const load = useCallback(async () => {
    try {
      const [s, t] = await Promise.all([
        fetch('/api/coldmail/settings', { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/coldmail/templates', { cache: 'no-store' }).then((r) => r.json()),
      ]);
      if (s.error || t.error) throw new Error(s.error ?? t.error);
      setSetup(s as SetupView);
      setTemplates(t.templates as ColdTemplate[]);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t load cold email settings.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const s = setup?.settings;
  const footerMissing = s ? [!s.postalAddress.trim() && 'postal address', !s.optOutLine.trim() && 'opt-out line', !s.adLine.trim() && 'ad line'].filter(Boolean) as string[] : [];

  return (
    <div className="relative z-10 flex h-full flex-col">
      <div className="no-scrollbar flex-1 overflow-y-auto">
        <div className="flex w-full flex-col gap-4 px-6 py-6 md:px-8" data-cold-emails="">
          <PageHeader
            title="Cold emails"
            lede="Templates, sender setup and every email sent. Send one from a lead card’s Email tab."
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href="/leads/live" className="btn btn-sm"><ArrowLeft size={13} /> Live Leads</Link>
                {tab === 'templates' && <button type="button" className="btn btn-sm btn-primary" onClick={() => go('editor', 'new')}><Plus size={13} weight="bold" /> New template</button>}
              </div>
            }
          />
          <nav className="flex flex-wrap gap-1" aria-label="Cold email sections">
            {TABS.map((t) => {
              const on = tab === t.id || (tab === 'editor' && t.id === 'templates');
              return (
                <button key={t.id} type="button" onClick={() => go(t.id)} aria-current={on ? 'page' : undefined}
                  className="rounded-[8px] border px-3 py-1.5 text-[13.5px]"
                  style={on ? { background: 'var(--panel)', borderColor: 'var(--rule)', fontWeight: 600 } : { borderColor: 'transparent', color: 'var(--fg-2)' }}>
                  {t.label}
                </button>
              );
            })}
          </nav>

          {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error} <button type="button" className="btn btn-xs ml-2" onClick={() => void load()}>Try again</button></p>}
          {setup && (footerMissing.length > 0 || !setup.smtpReady) && tab !== 'sender' && (
            <div className="rounded-[10px] border px-3.5 py-2.5 text-[13px]" style={{ borderColor: 'var(--warn)', background: 'var(--warn-glow)' }} data-sending-off="">
              <b className="block">Sending is off until setup is finished.</b>
              {[footerMissing.length ? `Set the ${footerMissing.join(', ')}` : '', !setup.smtpReady ? 'add the Zoho app password' : ''].filter(Boolean).join(', and ')}.{' '}
              <button type="button" className="underline" onClick={() => go('sender')}>Open Sender setup</button>
            </div>
          )}

          {tab === 'templates' && templates && <TemplatesList templates={templates} onEdit={(tid) => go('editor', tid)} onChanged={load} />}
          {tab === 'editor' && templates && setup && (
            <TemplateEditor
              key={id ?? 'new'}
              template={id && id !== 'new' ? templates.find((t) => t.id === id) ?? null : null}
              setup={setup}
              assetStamp={assetStamp}
              onSaved={async (t) => { await load(); go('editor', t.id); }}
              onBack={() => go('templates')}
            />
          )}
          {tab === 'sender' && setup && <SenderSetup setup={setup} onSaved={(v) => setSetup(v)} onAsset={() => { setAssetStamp(Date.now()); void load(); }} assetStamp={assetStamp} />}
          {tab === 'optouts' && <OptOuts />}
          {tab === 'sent' && <SentLog />}
        </div>
      </div>
    </div>
  );
}

function TemplatesList({ templates, onEdit, onChanged }: { templates: ColdTemplate[]; onEdit: (id: string) => void; onChanged: () => Promise<void> }) {
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = templates.filter((t) => Boolean(t.archived) === showArchived);

  async function act(t: ColdTemplate, what: 'duplicate' | 'archive' | 'restore') {
    setBusy(t.id);
    setError(null);
    try {
      const r = what === 'duplicate'
        ? await fetch('/api/coldmail/templates', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `${t.name} (copy)`.slice(0, 80), fit: t.fit, subject: t.subject, body: t.body }) })
        : await fetch(`/api/coldmail/templates/${encodeURIComponent(t.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ archived: what === 'archive' }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? 'Couldn’t save that.');
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save that.');
    } finally {
      setBusy(null);
    }
  }

  const subjectView = (subject: string) =>
    subject.split(/(\{\{\s*\w+\s*\}\})/).map((part, i) =>
      /^\{\{/.test(part)
        ? <span key={i} className="mono rounded-[5px] px-1 text-[11.5px]" style={{ background: 'var(--accent-glow)', color: 'var(--accent)' }}>{part.replace(/[{}\s]/g, '')}</span>
        : <span key={i}>{part}</span>,
    );

  return (
    <div className="flex flex-col gap-3">
      {error && <p className="text-[13px]" style={{ color: 'var(--danger)' }}>{error}</p>}
      <div className="overflow-x-auto rounded-[10px] border border-rule" style={{ background: 'var(--panel)' }}>
        <table className="w-full min-w-[680px] border-collapse text-[13.5px]" data-templates-table="">
          <thead>
            <tr className="text-left text-[12px] text-fg3" style={{ background: 'var(--panel-2)' }}>
              <th className="px-3 py-2 font-medium">Template</th><th className="px-3 py-2 font-medium">Subject</th><th className="px-3 py-2 font-medium">Fits</th>
              <th className="px-3 py-2 font-medium">Version</th><th className="px-3 py-2 font-medium">Edited</th><th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-fg3">{showArchived ? 'Nothing archived.' : 'No templates yet.'}</td></tr>}
            {shown.map((t) => {
              const emptyPs = /(^|\n)\s*P\.S\.?\s*(\n|$)/.test(t.body);
              return (
                <tr key={t.id} className="border-t align-top" style={{ borderColor: 'var(--rule-weak)' }}>
                  <td className="px-3 py-2.5">
                    <b>{t.name}</b>
                    {emptyPs && <span className="mono mt-1 block w-fit rounded-full px-2 text-[11px]" style={{ background: 'var(--warn-glow)', color: 'var(--warn)' }}>Empty P.S. line</span>}
                  </td>
                  <td className="px-3 py-2.5">{subjectView(t.subject)}<span className="block text-[11.5px] text-fg3">{blanksIn(t.body).length} blanks in the body</span></td>
                  <td className="px-3 py-2.5"><span className="mono rounded-full px-2 py-[2px] text-[11px]" style={{ background: 'var(--surface-2)' }}>{FIT_LABEL[t.fit]}</span></td>
                  <td className="px-3 py-2.5 tabular-nums">{t.version}</td>
                  <td className="px-3 py-2.5 tabular-nums">{new Date(t.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {!t.archived && <button type="button" className="btn btn-xs" onClick={() => onEdit(t.id)}>Edit</button>}
                      <button type="button" className="btn btn-xs" disabled={busy === t.id} onClick={() => void act(t, 'duplicate')}>Duplicate</button>
                      <button type="button" className="btn btn-xs" disabled={busy === t.id} onClick={() => void act(t, t.archived ? 'restore' : 'archive')}>{t.archived ? 'Restore' : 'Archive'}</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <button type="button" className="self-start text-[12.5px] text-fg2 underline underline-offset-2" onClick={() => setShowArchived((v) => !v)}>
        {showArchived ? 'Show templates in use' : `Show archived (${templates.filter((t) => t.archived).length})`}
      </button>
    </div>
  );
}
