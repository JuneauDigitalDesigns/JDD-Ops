'use client';

/**
 * Step 5, Their words: the client's own answers and their website, side by side, plus the
 * questions their customers really ask (`extensions.customerQuestions`, untagged ones here;
 * questions about one service are on that service's panel). The copywriter answers customer
 * questions first in the FAQ, from facts only (client-seo writes that prompt line).
 *
 * The website (Xander, 2026-11-18): this is the only place the intake collects the client's current
 * website. The step looks up the lead card the client came from and gives it to the Website block's
 * field (WebsiteLeadContext): an empty field is filled from the card once, labelled "From the lead
 * card"; a website typed here goes back to a card that has none, with a line in its activity. The
 * intake's own value is never overwritten, and neither is the card's (lib/intakeWebsite.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Plus, Trash } from '@phosphor-icons/react';
import type { CopyBrief, CopyBriefBlockId } from '@jdd/schema';
import type { SiteContent } from '@/data/site';
import type { SetField } from '@/components/fields';
import type { ResolvedBlock, WebsiteBlock } from '@/lib/copy-brief/types';
import { setWebsiteUrl } from '@/lib/copy-brief/mutations';
import { planWebsite, writeBackWebsite, type ClientLead } from '@/lib/intakeWebsite';
import { WebsiteLeadContext, type LeadSave, type WebsiteLeadValue } from './WebsiteLeadContext';
import BlockGroupPane from '../brief/BlockGroupPane';
import { Card, INPUT, Tag } from './ui';

type Update = (mutate: (brief: CopyBrief) => CopyBrief) => void;
type Question = { q: string; a: string; service?: string };

export default function WordsStep({
  blockIds, blocks, content, setField, onUpdate,
}: {
  blockIds: CopyBriefBlockId[];
  blocks: ResolvedBlock[];
  content: SiteContent;
  setField: SetField;
  onUpdate: Update;
}) {
  const all = (content.extensions?.customerQuestions ?? []) as Question[];
  const general = all.map((q, k) => ({ q, k })).filter(({ q }) => !q.service);
  const tagged = all.length - general.length;
  const write = (next: Question[]) => setField('extensions.customerQuestions', next.length ? next : null);

  // ── the client's lead card, for the website field ───────────────────────
  const params = useParams<{ slug?: string }>();
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  const websiteUrl = (blocks.find((b) => b.id === 'website') as WebsiteBlock | undefined)?.url ?? '';
  const [lead, setLead] = useState<ClientLead | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [save, setSave] = useState<LeadSave>('idle');

  useEffect(() => {
    if (!slug) { setLoaded(true); return; }
    let alive = true;
    fetch(`/api/intake/lead-website?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((body: { lead?: ClientLead | null }) => { if (alive) setLead(body.lead ?? null); })
      .catch(() => {})
      .finally(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, [slug]);

  // Carry the card's website into an EMPTY field, once. planWebsite never prefills over a value.
  const carried = useRef(false);
  useEffect(() => {
    if (!loaded || carried.current) return;
    carried.current = true;
    const { prefill } = planWebsite(websiteUrl, lead);
    if (prefill) onUpdate((b) => (b.websiteUrl?.trim() ? b : setWebsiteUrl(b, prefill)));
  }, [loaded, lead, websiteUrl, onUpdate]);

  // A website typed here goes to the lead card when the card has none. Never over the card's own.
  const onTyped = useCallback(async (url: string) => {
    if (!writeBackWebsite(lead, url)) return;
    setSave('saving');
    try {
      const res = await fetch('/api/intake/lead-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, websiteUrl: url.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; websiteUrl?: string; kept?: string | null };
      if (res.ok && body.ok && body.websiteUrl) {
        setLead((l) => (l ? { ...l, websiteUrl: body.websiteUrl } : l));
        setSave('saved');
      } else if (res.status === 409) {
        setLead((l) => (l ? { ...l, websiteUrl: body.kept ?? l.websiteUrl } : l));
        setSave('kept');
      } else {
        setSave('failed');
      }
    } catch {
      setSave('failed');
    }
  }, [lead, slug]);

  const leadValue = useMemo<WebsiteLeadValue>(() => ({ loaded, lead, save, onTyped }), [loaded, lead, save, onTyped]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3.5 px-6 py-4">
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1">
        <h2 className="font-display text-[28px] font-bold leading-none text-uiInk">Their words</h2>
        <span className="text-xs text-uiFg3">The client&apos;s own answers, their website, and questions their customers ask.</span>
      </div>
      <div className="grid min-h-0 flex-1 gap-3.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-h-0">
          <WebsiteLeadContext.Provider value={leadValue}>
            <BlockGroupPane blockIds={blockIds} blocks={blocks} content={content} setField={setField} onUpdate={onUpdate} columns />
          </WebsiteLeadContext.Provider>
        </div>
        <Card
          title="Customer questions"
          right={<Tag>Optional</Tag>}
          bodyClassName="space-y-2 p-3.5"
        >
          {general.map(({ q, k }) => (
            <div key={k} className="space-y-1 rounded-lg border border-uiCardRule/70 bg-panel p-2">
              <div className="flex gap-1.5">
                <input
                  aria-label="Question"
                  value={q.q}
                  onChange={(e) => write(all.map((x, j) => (j === k ? { ...x, q: e.target.value } : x)))}
                  className={`${INPUT} h-7`}
                />
                <button type="button" aria-label="Remove question" onClick={() => write(all.filter((_, j) => j !== k))} className="shrink-0 rounded p-1 text-uiFg3 hover:text-uiInk"><Trash size={13} /></button>
              </div>
              <input
                aria-label="The client's answer"
                value={q.a}
                placeholder="Answer: not given"
                onChange={(e) => write(all.map((x, j) => (j === k ? { ...x, a: e.target.value } : x)))}
                className={`${INPUT} h-7 text-xs`}
              />
            </div>
          ))}
          <button type="button" className="btn btn-sm" onClick={() => write([...all, { q: '', a: '' }])}>
            <Plus size={12} /> Question
          </button>
          <p className="text-2xs leading-relaxed text-uiFg3">
            Used first in the FAQ, as asked. Answers come from the facts only.
            {tagged > 0 && ` ${tagged} more on the Services step, tagged to a service.`}
          </p>
        </Card>
      </div>
    </div>
  );
}
