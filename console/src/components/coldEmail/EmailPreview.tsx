'use client';
// The email exactly as it will be sent, drawn from the same renderEmail the send uses
// (lib/coldEmail/render.ts). The monogram's cid is swapped for the console's copy of the file, and
// the flyer shows as the attachment it will be. Blanks still empty show red, as [Label].

import { useMemo, useState } from 'react';
import { Paperclip } from '@phosphor-icons/react';
import { renderEmail } from '@/lib/coldEmail/render';
import { blankLabel } from '@/lib/coldEmail/fill';
import { LOGO_CID_PREVIEW } from '@/lib/coldEmail/previewConsts';
import type { ColdAssetMeta, ColdSettings } from '@/lib/coldEmail/types';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function EmailPreview({
  subject, body, settings, flyer, logo, to, assetStamp,
}: {
  subject: string;
  body: string;
  settings: ColdSettings;
  flyer: ColdAssetMeta | null;
  logo: ColdAssetMeta | null;
  to?: string;
  /** Changes when a file is replaced, so the preview reloads it. */
  assetStamp?: number;
}) {
  const [view, setView] = useState<'html' | 'text'>('html');
  const shownLogo = logo ? { width: logo.width && logo.height ? Math.round((logo.width * 44) / logo.height) : 76, height: 44 } : null;
  const { html, text } = useMemo(
    () => renderEmail({
      body,
      signature: settings.signature,
      footer: [settings.adLine, settings.optOutLine, settings.postalAddress],
      logo: shownLogo ? { cid: LOGO_CID_PREVIEW, ...shownLogo } : null,
    }),
    [body, settings, shownLogo?.width], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // In the preview only: the cid points at the console's file, and an empty blank shows red.
  const shown = html
    .replace(`cid:${LOGO_CID_PREVIEW}`, `/api/coldmail/assets/logo?v=${assetStamp ?? 0}`)
    .replace(/\{\{\s*([A-Za-z0-9]+)\s*\}\}/g, (_m, k: string) => `<span style="background:#f7dccf;color:#c2401c;border-radius:3px;padding:0 3px;font-family:monospace;font-size:13px;">[${esc(blankLabel(k))}]</span>`)
    .replace('<body style="margin:0;padding:0;">', '<body style="margin:0;padding:16px 18px;background:#ffffff;">');
  const footMissing = [!settings.adLine.trim() && 'ad line', !settings.optOutLine.trim() && 'opt-out line', !settings.postalAddress.trim() && 'postal address'].filter(Boolean);
  const subjectShown = subject.replace(/\{\{\s*([A-Za-z0-9]+)\s*\}\}/g, (_m, k: string) => `[${blankLabel(k)}]`);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <div className="inline-flex overflow-hidden rounded-[7px] border border-rule text-[12px]" role="group" aria-label="Email version">
          {(['html', 'text'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="px-2.5 py-1" style={view === v ? { background: 'var(--fg)', color: 'var(--bg)' } : undefined}>
              {v === 'html' ? 'How it looks' : 'Plain-text copy'}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-hidden rounded-[10px] border" style={{ borderColor: '#e3e3e3', background: '#ffffff', color: '#202124' }}>
        <div className="flex flex-col gap-1 border-b px-[18px] py-3" style={{ borderColor: '#e3e3e3' }}>
          <div className="text-[17px] leading-snug" style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}>{subjectShown || <span style={{ color: '#9aa0a6' }}>No subject</span>}</div>
          <div className="text-[12.5px]" style={{ color: '#5f6368', fontFamily: 'Arial, Helvetica, sans-serif' }}>
            <b style={{ color: '#202124' }}>{settings.fromName}</b> &lt;{settings.fromEmail}&gt;{to ? <> · to {to}</> : null}
          </div>
        </div>
        {view === 'html' ? (
          <iframe title="Email preview" srcDoc={shown} sandbox="" className="block h-[520px] w-full" style={{ border: 0, background: '#fff' }} />
        ) : (
          <pre className="m-0 whitespace-pre-wrap px-[18px] py-4 text-[12.5px]" style={{ fontFamily: 'var(--font-dm-mono), monospace', color: '#202124' }}>{text}</pre>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t px-[18px] py-2.5 text-[12.5px]" style={{ borderColor: '#e3e3e3', color: '#5f6368' }}>
          {flyer ? (
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-1" style={{ borderColor: '#e3e3e3' }}>
              <Paperclip size={13} /> {flyer.name} · {Math.round(flyer.size / 1024)} KB
            </span>
          ) : (
            <span style={{ color: '#c2401c' }}>No flyer attached</span>
          )}
        </div>
      </div>
      {footMissing.length > 0 && (
        <p className="text-2xs text-fg3">Not set yet, so not shown: {footMissing.join(', ')}. Sending stays off until they are.</p>
      )}
    </div>
  );
}
