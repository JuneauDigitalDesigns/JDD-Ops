/**
 * Cold email from a lead card (Xander, 2026-11-28): the stored shapes. Client-safe.
 *
 * Sent from Xander's own Zoho mailbox over SMTP, one email per click. Never through Resend: its
 * Acceptable Use Policy bans cold outreach, and the same Resend account carries all the agency's
 * transactional mail (welcome, terms, tickets).
 */

/** Which leads a template is true for. "No website" templates say "you don't appear to have a website". */
export type TemplateFit = 'no-website' | 'has-website' | 'any';
export const TEMPLATE_FITS: TemplateFit[] = ['no-website', 'has-website', 'any'];

export interface ColdTemplateVersion {
  version: number;
  subject: string;
  body: string;
  savedAt: number;
}

export interface ColdTemplate {
  id: string;
  name: string;
  fit: TemplateFit;
  /**
   * One line. Blanks are `{{fieldKey}}` (lib/coldEmail/fields.ts).
   */
  subject: string;
  /**
   * Paragraphs separated by a blank line. `{{fieldKey}}` for a blank, `**text**` for bold. Nothing
   * else is markup: every other character is sent as written.
   */
  body: string;
  version: number;
  updatedAt: number;
  createdAt: number;
  archived?: boolean;
  /** The last few saved versions, newest first, for undo. The current one is not repeated here. */
  history?: ColdTemplateVersion[];
}

/** The sender's own settings. The three footer lines are Xander's words only, and start empty. */
export interface ColdSettings {
  fromName: string;
  fromEmail: string;
  /** Lines, as typed. The first is the name (bold), the second the title (grey). */
  signature: string;
  postalAddress: string;
  optOutLine: string;
  adLine: string;
  dailyCap: number;
  minGapMinutes: number;
  /** Warn when the same lead was emailed within this many days. */
  repeatWarnDays: number;
  /** A lead in Maine, Utah or California: refuse the send, or warn and let a tick override. */
  restrictedStates: 'block' | 'warn';
  updatedAt?: number;
}

export interface ColdSend {
  id: string;
  leadId: string;
  /** The business name when sent, for the Sent list after a lead is renamed or deleted. */
  business: string;
  to: string;
  templateId: string;
  templateName: string;
  templateVersion: number;
  subject: string;
  at: number;
  status: 'sent' | 'failed';
  /** The provider's Message-ID on success; a short error code on failure. Never an error's text. */
  messageId?: string;
  error?: string;
}

export interface Suppression {
  /** A lower-cased address, or `@domain.com` for a whole business. */
  entry: string;
  at: number;
  leadId?: string;
  business?: string;
  how: 'card' | 'list';
}

/** A flyer or logo kept for every email. */
export interface ColdAssetMeta {
  kind: 'flyer' | 'logo';
  name: string;
  size: number;
  mime: string;
  width?: number;
  height?: number;
  sha256: string;
  updatedAt: number;
  /** Shipped with the console (data/cold-email), not uploaded. */
  builtIn: boolean;
}
