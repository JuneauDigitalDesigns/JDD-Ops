'use client';
// Photos for the lead's preview, section by section (Xander, 2026-11-18): the hero, the about
// picture and each service's picture. Upload one (kept as one of the lead's files on this machine,
// raster only) or paste an https link; it replaces the stock photo in that section. Each section
// shows what the preview shows now: the photo chosen for it, their own photo, or the stock one.
// Preview only (lib/leadPreviewPhotos.ts).
//
// The monogram and the wordmark (2026-11-21) sit after the hero, in the intake's Photos step order
// (lib/photo-places.ts), named, described and buttoned in that step's approved words
// (lib/photo-wording.ts). With none chosen the site shows the business name, so they read "Not
// given" rather than "Stock photo".

import { useMemo, useRef, useState } from 'react';
import { Image as ImageIcon, LinkSimple, UploadSimple, X } from '@phosphor-icons/react';
import { buildLeadPreview } from '@/lib/lead-preview';
import { PREVIEW_PHOTO_UI, previewLink } from '@/lib/leadPreviewPhotos';
import { leadFileUrl } from '@/lib/leadFilesUrl';
import { leadFacts } from '@/lib/leadFacts';
import { PHOTO_WORDS } from '@/lib/photo-wording';
import type { LeadPreviewPhoto, PreviewPhotoSlot, QueuedLead } from '@/lib/leadTypes';
import type { SalesPatch } from './BusinessTab';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

type Slot = {
  slot: PreviewPhotoSlot;
  label: string;
  shown: string;
  /** The logos only: the Photos step's line under the title and its button. */
  line?: string;
  upload?: string;
};
const isLogo = (slot: PreviewPhotoSlot) => slot === 'monogram' || slot === 'logo';

export default function PreviewPhotos({ lead, onPatch }: { lead: QueuedLead; onPatch: (p: SalesPatch) => Promise<void> }) {
  const chosen = lead.previewPhotos ?? {};
  const own = leadFacts(lead).photos.length > 0;
  const slots = useMemo<Slot[]>(() => {
    const model = buildLeadPreview(lead);
    const c = model.content;
    const items = (c.services?.items ?? []) as unknown as { slug?: string; image?: { url?: string } }[];
    return [
      { slot: 'hero', label: PREVIEW_PHOTO_UI.hero, shown: String(c.images?.hero?.portrait ?? '') },
      { slot: 'monogram', label: PHOTO_WORDS.monogram.title, line: PHOTO_WORDS.monogram.line, upload: PHOTO_WORDS.monogram.upload, shown: String(c.images?.nav?.logoImage ?? '') },
      { slot: 'logo', label: PHOTO_WORDS.wordmark.title, line: PHOTO_WORDS.wordmark.line, upload: PHOTO_WORDS.wordmark.upload, shown: String(c.images?.footer?.logoImage ?? '') },
      { slot: 'about', label: PREVIEW_PHOTO_UI.about, shown: String(c.images?.about?.feature ?? '') },
      ...model.services.map((s) => ({
        slot: `service:${s.slug}` as PreviewPhotoSlot,
        label: PREVIEW_PHOTO_UI.service(s.name),
        shown: String(items.find((it) => it.slug === s.slug)?.image?.url ?? ''),
      })),
    ];
  }, [lead]);

  const save = (slot: PreviewPhotoSlot, photo: LeadPreviewPhoto | null) => {
    const next: Record<string, LeadPreviewPhoto> = {};
    for (const [k, v] of Object.entries(chosen)) if (v && k !== slot) next[k] = v;
    if (photo) next[slot] = photo;
    return onPatch({ previewPhotos: next });
  };

  return (
    <section data-preview-photos="" className="flex flex-col gap-2.5">
      <div>
        <h3 className="text-[13.5px] font-bold">{PREVIEW_PHOTO_UI.heading}</h3>
        <p className="mt-0.5 text-[11.5px] text-fg3">{PREVIEW_PHOTO_UI.hint}</p>
      </div>
      <div className="flex flex-col gap-2">
        {slots.map((s) => (
          <SlotRow
            key={s.slot}
            leadId={lead.id}
            slot={s}
            photo={chosen[s.slot]}
            source={chosen[s.slot] ? PREVIEW_PHOTO_UI.chosen : isLogo(s.slot) ? PHOTO_WORDS.notGiven : own && (s.slot === 'hero' || s.slot === 'about') ? PREVIEW_PHOTO_UI.own : PREVIEW_PHOTO_UI.stock}
            onSave={(p) => save(s.slot, p)}
          />
        ))}
      </div>
    </section>
  );
}

function SlotRow({
  leadId, slot, photo, source, onSave,
}: {
  leadId: string;
  slot: Slot;
  photo: LeadPreviewPhoto | undefined;
  source: string;
  onSave: (p: LeadPreviewPhoto | null) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = photo?.url || slot.shown;
  const logo = isLogo(slot.slot);

  async function upload(file: File) {
    setError(null);
    if (!IMAGE_TYPES.includes(file.type)) { setError(PREVIEW_PHOTO_UI.errors.type); return; }
    if (file.size > MAX_IMAGE_BYTES) { setError(PREVIEW_PHOTO_UI.errors.size); return; }
    setBusy(true);
    try {
      const res = await fetch(`/api/leads/${leadId}/files?purpose=preview`, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) },
        body: file,
      });
      const body = (await res.json().catch(() => ({}))) as { file?: { id: string }; error?: string };
      if (!res.ok || !body.file) { setError(PREVIEW_PHOTO_UI.errors[body.error ?? 'failed'] ?? PREVIEW_PHOTO_UI.errors.failed); return; }
      await onSave({ kind: 'upload', fileId: body.file.id, url: leadFileUrl(leadId, body.file.id) });
    } catch {
      setError(PREVIEW_PHOTO_UI.errors.failed);
    } finally {
      setBusy(false);
    }
  }

  async function applyLink() {
    const url = previewLink(link);
    if (!url) { setError(PREVIEW_PHOTO_UI.errors.link); return; }
    setError(null);
    setLink('');
    await onSave({ kind: 'link', url });
  }

  return (
    <div data-preview-slot={slot.slot} className="grid grid-cols-[84px_minmax(0,1fr)] gap-2.5 rounded-[10px] border border-rule p-2" style={{ background: 'var(--surface)' }}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[7px] border border-rule" style={{ background: 'var(--surface-2)' }}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" referrerPolicy="no-referrer" loading="lazy" className={logo ? 'h-full w-full object-contain p-1.5' : 'h-full w-full object-cover'} />
        ) : (
          <span className="grid h-full w-full place-items-center text-fg3"><ImageIcon size={18} /></span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs font-semibold">{slot.label}</span>
          <span className="text-[10.5px] text-fg3">{source}</span>
          {photo && (
            <button type="button" aria-label={`${PREVIEW_PHOTO_UI.remove}: ${slot.label}`} title={PREVIEW_PHOTO_UI.remove} onClick={() => void onSave(null)} className="text-fg3 hover:text-fg">
              <X size={12} />
            </button>
          )}
        </div>
        {slot.line && <p className="text-[11px] leading-[1.4] text-fg3">{slot.line}</p>}
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn-sm shrink-0 gap-1" disabled={busy} onClick={() => input.current?.click()}>
            <UploadSimple size={12} /> {busy ? PREVIEW_PHOTO_UI.uploading : slot.upload ?? PREVIEW_PHOTO_UI.upload}
          </button>
          <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
          <span className="relative min-w-0 flex-1">
            <LinkSimple size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-fg3" />
            <input
              value={link}
              onChange={(e) => { setLink(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyLink(); } }}
              placeholder={PREVIEW_PHOTO_UI.linkPlaceholder}
              aria-label={`${PREVIEW_PHOTO_UI.linkPlaceholder}: ${slot.label}`}
              className="h-7 w-full rounded-[7px] border border-rule bg-[var(--panel)] pl-6 pr-2 text-xs"
            />
          </span>
          {link.trim() && <button type="button" className="btn btn-sm shrink-0" onClick={() => void applyLink()}>{PREVIEW_PHOTO_UI.use}</button>}
        </div>
        {error && <p role="status" className="text-[11px]" style={{ color: 'var(--danger)' }}>{error}</p>}
      </div>
    </div>
  );
}
