/**
 * The whole cold email as nodemailer takes it. Client-safe and pure (no transport, no files), so the
 * tests build real MIME from it with nodemailer's own stream transport.
 */
import { renderEmail } from './render';
import type { ColdAssetMeta, ColdSettings } from './types';

/** The monogram is shown 44px tall, in proportion. */
export function logoShownSize(meta: Pick<ColdAssetMeta, 'width' | 'height'>): { width: number; height: number } {
  const h = 44;
  const w = meta.width && meta.height ? Math.round((meta.width * h) / meta.height) : Math.round(h * 1.73);
  return { width: w, height: h };
}

export const LOGO_CID = 'jdd-monogram@juneaudigitaldesigns.com';

export interface MessageParts {
  settings: ColdSettings;
  to: string;
  subject: string;
  /** The filled body. */
  body: string;
  flyer: { meta: ColdAssetMeta; bytes: Buffer } | null;
  logo: { meta: ColdAssetMeta; bytes: Buffer } | null;
}

/**
 * The message: From and Reply-To are the sender, the HTML and text
 * parts come from renderEmail, the monogram is an inline image and the flyer a normal attachment.
 * List-Unsubscribe is a mailto to the sender: the console is local, so there is no web link to offer.
 */
export function buildMessage(p: MessageParts) {
  const s = p.settings;
  const logo = p.logo ? { cid: LOGO_CID, ...logoShownSize(p.logo.meta) } : null;
  const { html, text } = renderEmail({ body: p.body, signature: s.signature, footer: [s.adLine, s.optOutLine, s.postalAddress], logo });
  const attachments: { filename: string; content: Buffer; contentType: string; cid?: string; contentDisposition?: 'inline' | 'attachment' }[] = [];
  if (p.logo) attachments.push({ filename: 'jdd-monogram.png', content: p.logo.bytes, contentType: p.logo.meta.mime, cid: LOGO_CID, contentDisposition: 'inline' });
  if (p.flyer) attachments.push({ filename: p.flyer.meta.name, content: p.flyer.bytes, contentType: p.flyer.meta.mime, contentDisposition: 'attachment' });
  return {
    from: { name: s.fromName, address: s.fromEmail },
    replyTo: s.fromEmail,
    to: p.to,
    subject: p.subject,
    text,
    html,
    attachments,
    headers: { 'List-Unsubscribe': `<mailto:${s.fromEmail}?subject=unsubscribe>` },
  };
}

