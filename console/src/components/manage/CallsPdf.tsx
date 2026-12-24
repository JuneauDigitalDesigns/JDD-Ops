'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * The PDF of a departed client's calls and inquiries, saved before the teardown deleted them. It
 * is the only copy left: the operator emails it to the client, then deletes it.
 */
export default function CallsPdf({ id, calls, inquiries, overdue }: { id: string; calls: number; inquiries: number; overdue: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const href = `/api/manage/archive/${encodeURIComponent(id)}/calls-pdf`;

  async function remove() {
    if (!window.confirm('Delete the calls PDF? It is the only copy, and this cannot be undone.')) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(href, { method: 'DELETE' });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? 'Could not delete the PDF.');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the PDF.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel mb-4 flex flex-col gap-3 p-5">
      <h2 className="font-display text-lg font-semibold tracking-tightish text-fg">Calls PDF</h2>
      <p className="text-xs text-fg2">
        {calls} call{calls === 1 ? '' : 's'} and {inquiries} website inquir{inquiries === 1 ? 'y' : 'ies'}. Email it to the client.
      </p>
      {overdue && (
        <p className="text-xs" style={{ color: 'var(--danger)' }}>
          Older than 60 days. The terms promise call data is deleted by then.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <a href={href} download className="btn btn-sm">
          Download calls PDF
        </a>
        <button type="button" onClick={() => void remove()} disabled={busy} className="btn btn-sm">
          Delete calls PDF
        </button>
      </div>
      {error && (
        <p className="text-xs" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      )}
    </section>
  );
}
