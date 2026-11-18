'use client';
// The lead card's Files list (Xander, 2026-11-18): files attached to the lead, and the images
// dropped into its Notes, kept on this machine's disk only (lib/leadFiles.ts). Each row has the
// name (it opens the file), size and date, a download link, and Remove behind a confirm. Attach by
// the button or by dropping files on the list.

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { DownloadSimple, File, FileImage, FilePdf, Paperclip, X } from '@phosphor-icons/react';
import { FILES_UI, fileSizeLabel } from '@/lib/leadFilesCopy';
import { absoluteTime, relativeTime } from '@/lib/relativeTime';

interface LeadFileRow {
  id: string;
  name: string;
  size: number;
  mime: string;
  inline: boolean;
  image: boolean;
  addedAt: number;
}

/** What the picker offers; the server decides by the bytes either way. */
const ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv';
const MAX_BYTES = 25 * 1024 * 1024;

export default function LeadFiles({ leadId }: { leadId: string }) {
  const [files, setFiles] = useState<LeadFileRow[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const base = `/api/leads/${leadId}/files`;

  const load = useCallback(async () => {
    try {
      const res = await fetch(base, { cache: 'no-store' });
      const body = (await res.json()) as { files?: LeadFileRow[] };
      setFiles(body.files ?? []);
    } catch {
      setFiles([]);
    }
  }, [base]);

  useEffect(() => {
    setFiles(null);
    setConfirmId(null);
    setError(null);
    void load();
  }, [load]);

  async function upload(list: FileList | File[]) {
    const picked = Array.from(list);
    if (!picked.length) return;
    setUploading(true);
    setError(null);
    let failed: string | null = null;
    for (const f of picked) {
      if (f.size > MAX_BYTES) { failed = 'size'; continue; }
      try {
        const res = await fetch(base, {
          method: 'POST',
          headers: { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(f.name) },
          body: f,
        });
        if (!res.ok) failed = ((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'failed';
      } catch {
        failed = 'failed';
      }
    }
    setUploading(false);
    if (failed) setError(FILES_UI.errors[failed] ?? FILES_UI.errors.failed);
    await load();
  }

  async function remove(id: string) {
    setConfirmId(null);
    try {
      const res = await fetch(`${base}/${id}`, { method: 'DELETE' });
      if (!res.ok) setError(FILES_UI.errors.removeFailed);
    } catch {
      setError(FILES_UI.errors.removeFailed);
    }
    await load();
  }

  function onDrop(e: DragEvent<HTMLElement>) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
  }

  return (
    <section
      data-lead-files=""
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
      className="rounded-[10px]"
      style={dragOver ? { outline: '2px dashed var(--accent)', outlineOffset: 4 } : undefined}
    >
      <div className="mb-2 flex items-center gap-2">
        <h3 className="meta">{FILES_UI.heading}</h3>
        {/* What a lead holds, as the button's tooltip (2026-11-18): the card gives Notes that height. */}
        <button type="button" title={FILES_UI.hint} className="btn btn-sm ml-auto flex items-center gap-1.5" disabled={uploading} onClick={() => input.current?.click()}>
          <Paperclip size={13} />
          {uploading ? FILES_UI.uploading : FILES_UI.attach}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => { if (e.target.files) void upload(e.target.files); e.target.value = ''; }}
        />
      </div>

      {files && files.length === 0 && <p className="text-xs text-fg3">{FILES_UI.none}</p>}
      {files && files.length > 0 && (
        <ul className="flex flex-col gap-1">
          {files.map((f) => {
            const Icon = f.image ? FileImage : f.mime === 'application/pdf' ? FilePdf : File;
            const href = `${base}/${f.id}`;
            return (
              <li key={f.id} className="rounded-[8px] border border-rule px-2.5 py-1.5" style={{ background: 'var(--surface)' }}>
                {confirmId === f.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 text-xs text-fg2">{FILES_UI.confirmRemove(f.name)}</p>
                    <button type="button" className="btn btn-sm" style={{ color: 'var(--danger)' }} onClick={() => void remove(f.id)}>{FILES_UI.remove}</button>
                    <button type="button" className="btn btn-sm" onClick={() => setConfirmId(null)}>{FILES_UI.cancel}</button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="shrink-0 text-fg3" aria-hidden="true" />
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={FILES_UI.open}
                      className="min-w-0 flex-1 truncate text-xs font-medium hover:underline"
                    >
                      {f.name}
                    </a>
                    <span className="mono shrink-0 text-[11px] text-fg3">{fileSizeLabel(f.size)}</span>
                    <span className="shrink-0 text-[11px] text-fg3" title={absoluteTime(f.addedAt)}>{relativeTime(f.addedAt)}</span>
                    <a href={`${href}?download=1`} aria-label={`${FILES_UI.download} ${f.name}`} title={FILES_UI.download} className="shrink-0 rounded p-0.5 text-fg2 hover:text-fg">
                      <DownloadSimple size={14} />
                    </a>
                    <button type="button" aria-label={`${FILES_UI.remove} ${f.name}`} title={FILES_UI.remove} className="shrink-0 rounded p-0.5 text-fg2 hover:text-fg" onClick={() => setConfirmId(f.id)}>
                      <X size={14} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="status" className="mt-1.5 text-[11.5px]" style={{ color: 'var(--danger)' }}>{error}</p>}
    </section>
  );
}
