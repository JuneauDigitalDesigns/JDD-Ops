'use client';

/**
 * Client-sent facts in the intake (lib/client-facts.ts): each pending photo, review or job
 * description a client sent from the portal wizard, tagged "Client" (W130), with Keep and Remove.
 *
 * Keep tells the agency first and only then writes the fact into the intake, so a failed call never
 * leaves a fact in the intake that the agency still counts as pending (or imports it twice on a
 * retry). Remove only tells the agency: nothing is written, and the client's notice goes back to
 * waiting for facts (W92, the Search Console session's job).
 */
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CircleNotch } from '@phosphor-icons/react';
import type { SiteContent } from '@/data/site';
import type { SetField } from '@/components/fields';
import { previewSrc } from '@/lib/stagedUploads';
import {
  clientFactItems, clientPhotoUrls, keepWrites,
  type ClientFactItem, type ClientFactsRecord,
} from '@/lib/client-facts';
import { Tag } from './ui';

/** Approved labels (W130, and the two buttons). */
export const CLIENT_TAG = 'Client';
export const KEEP_LABEL = 'Keep';
export const REMOVE_LABEL = 'Remove';
/** A failed Keep or Remove: the start of the autosave's approved "Not saved. Retrying". Nothing
 *  changed, so the buttons stay and the operator presses again. */
const NOT_SAVED = 'Not saved';

/** The site's client-sent facts, loaded once per mount, and a way to decide one. */
export function useClientFacts() {
  const params = useParams<{ slug?: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const [records, setRecords] = useState<ClientFactsRecord[]>([]);
  useEffect(() => {
    if (!slug) return;
    let live = true;
    fetch(`/api/build/client-facts?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d: { records?: ClientFactsRecord[] }) => { if (live) setRecords(d.records ?? []); })
      .catch(() => {});
    return () => { live = false; };
  }, [slug]);

  const decide = useCallback(async (item: ClientFactItem, status: 'accepted' | 'rejected'): Promise<string | null> => {
    const r = await fetch('/api/build/client-facts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ slug, proposalId: item.proposalId, kind: item.kind, id: item.id, status }),
    }).catch(() => null);
    if (!r) return NOT_SAVED;
    const d = (await r.json().catch(() => ({}))) as { record?: ClientFactsRecord; error?: string };
    if (!r.ok || !d.record) return NOT_SAVED;
    setRecords((prev) => prev.map((x) => (x.proposalId === d.record!.proposalId ? d.record! : x)));
    return null;
  }, [slug]);

  return { records, items: clientFactItems(records), keptPhotoUrls: clientPhotoUrls(records), decide };
}

/** Pending client facts, one row each: what it is, its town, the Client tag, Keep and Remove. */
export function ClientFactRows({
  items, content, setField, decide,
}: {
  items: ClientFactItem[];
  content: SiteContent;
  setField: SetField;
  decide: (item: ClientFactItem, status: 'accepted' | 'rejected') => Promise<string | null>;
}) {
  const pending = items.filter((i) => i.status === 'pending');
  // A kept job description writes nothing to content (no field holds client job text), so it stays
  // in view here, tagged Client, for the operator to use (the Search Console session, 2026-11-14).
  const keptJobs = items.filter((i) => i.kind === 'job' && i.status === 'accepted');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!pending.length && !keptJobs.length) return null;

  async function act(item: ClientFactItem, status: 'accepted' | 'rejected') {
    setBusy(item.id);
    setError(null);
    const err = await decide(item, status);
    if (err) setError(err);
    else if (status === 'accepted') for (const [p, v] of Object.entries(keepWrites(content, item))) setField(p, v);
    setBusy(null);
  }

  return (
    <div className="space-y-1.5" data-testid="client-facts">
      {pending.map((item) => (
        <div key={`${item.kind}:${item.id}`} className="flex items-center gap-2.5 rounded-lg border border-[rgba(31,111,120,.35)] bg-[rgba(31,111,120,.05)] px-2.5 py-2">
          {item.kind === 'photo' ? (
            <span className="h-10 w-14 shrink-0 overflow-hidden rounded-md bg-uiSurface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewSrc(item.url) || item.url} alt="" className="h-full w-full object-cover" />
            </span>
          ) : null}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-[13px] leading-snug text-uiInk">
              {item.kind === 'photo' ? (item.alt || item.filename) : item.text}
            </span>
            <span className="mt-0.5 block font-chromeMono text-[11px] text-uiFg3">
              {[item.kind === 'review' ? item.name : null, item.town].filter(Boolean).join(' · ')}
            </span>
          </span>
          <Tag tone="teal">{CLIENT_TAG}</Tag>
          <button type="button" disabled={busy !== null} onClick={() => act(item, 'accepted')} className="btn btn-sm btn-primary shrink-0 disabled:opacity-50">
            {busy === item.id ? <CircleNotch size={12} className="animate-spin" /> : null}{KEEP_LABEL}
          </button>
          <button type="button" disabled={busy !== null} onClick={() => act(item, 'rejected')} className="btn btn-sm shrink-0 disabled:opacity-50">
            {REMOVE_LABEL}
          </button>
        </div>
      ))}
      {keptJobs.map((item) => (
        <div key={`kept:${item.id}`} className="flex items-start gap-2.5 rounded-lg border border-uiCardRule/70 bg-panel px-2.5 py-2">
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] leading-snug text-uiInk">{item.kind === 'job' ? item.text : ''}</span>
            <span className="mt-0.5 block font-chromeMono text-[11px] text-uiFg3">{item.town}</span>
          </span>
          <Tag tone="teal">{CLIENT_TAG}</Tag>
        </div>
      ))}
      {error && <p role="alert" className="text-2xs text-danger">{error}</p>}
    </div>
  );
}
