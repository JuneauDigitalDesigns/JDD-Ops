import 'server-only';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { buildMessage, type MessageParts } from './message';
import type { ColdSettings } from './types';

export { LOGO_CID, buildMessage, type MessageParts } from './message';

/**
 * Sending, through Xander's own Zoho mailbox over SMTP. The password is an app-specific Zoho
 * password in console/.env.local (COLD_EMAIL_SMTP_PASS). It is read here and nowhere else, and is
 * never logged, returned or audited.
 */
export function smtpReady(): boolean {
  return Boolean(process.env.COLD_EMAIL_SMTP_PASS?.trim());
}

function smtpTransport(settings: ColdSettings): Transporter {
  const port = Number(process.env.COLD_EMAIL_SMTP_PORT || 465);
  return nodemailer.createTransport({
    host: process.env.COLD_EMAIL_SMTP_HOST || 'smtp.zoho.com',
    port,
    secure: port === 465,
    auth: { user: process.env.COLD_EMAIL_SMTP_USER || settings.fromEmail, pass: process.env.COLD_EMAIL_SMTP_PASS ?? '' },
    connectionTimeout: 20_000,
    socketTimeout: 30_000,
  });
}

export type SendOutcome = { ok: true; messageId: string } | { ok: false; code: string };

/** Send one message. A transport can be passed in (the tests use nodemailer's own stream transport). */
export async function sendMessage(p: MessageParts, transport?: Transporter): Promise<SendOutcome> {
  const t = transport ?? smtpTransport(p.settings);
  try {
    const info = await t.sendMail(buildMessage(p));
    return { ok: true, messageId: String(info.messageId ?? '') };
  } catch (e) {
    // Only nodemailer's short code (EAUTH, ECONNECTION, EENVELOPE …) leaves this function.
    const code = e && typeof e === 'object' && 'code' in e && typeof (e as { code: unknown }).code === 'string' ? (e as { code: string }).code : 'ESEND';
    return { ok: false, code };
  }
}

/** What a failed send's code means, for the Sent list and the card. */
export function sendErrorText(code: string): string {
  if (code === 'EAUTH') return 'Zoho refused the login. Check the app password.';
  if (code === 'ECONNECTION' || code === 'ETIMEDOUT' || code === 'ESOCKET') return 'Couldn’t reach Zoho. Check the connection and try again.';
  if (code === 'EENVELOPE') return 'Zoho refused the address.';
  if (code === 'EMESSAGE') return 'Zoho refused the message.';
  return 'The email didn’t go out.';
}
