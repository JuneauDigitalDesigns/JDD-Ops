import 'server-only';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * A durable record of every write /manage makes — env saves, Vercel syncs, redeploys,
 * portal attaches, agent-prompt pushes.
 *
 * The console has no auth of any kind, so this is the only thing that can answer "what
 * did I change on this client, and when?" after the fact. /manage → Overview renders the
 * last few entries as Recent activity.
 *
 * Lives beside progress.json in .state/ (gitignored via `**\/.state/`), and resolves the
 * directory the same way state.ts does — process.cwd() is the console app dir.
 */
const STATE_DIR = resolve(process.cwd(), '.state');
const AUDIT_FILE = resolve(STATE_DIR, 'audit.ndjson');

/** Keep the tail bounded; rotation drops the oldest entries past this. */
const MAX_BYTES = 1_000_000;
const KEEP_LINES = 2000;

export type AuditAction =
  | 'env.save'
  | 'env.sync'
  | 'env.pull'
  | 'deploy.trigger'
  | 'portal.attach'
  | 'portal.repair'
  | 'portal.detach'
  | 'agent.prompt.save'
  | 'agent.prompt.push'
  | 'agent.ai_statement'
  | 'domain.add'
  // A hostname put on the site's lead-form Turnstile widget: hostnames only, never a secret.
  | 'turnstile.hostnames'
  | 'domain.verify'
  // The Google listing the Business Profile report reads, pinned or unpinned by place ID.
  | 'gbp.place'
  | 'canonical.set'
  | 'plan.upgrade'
  | 'plan.downgrade'
  | 'plan.downgrade.request'
  | 'plan.downgrade.website'
  | 'plan.downgrade.withdraw'
  | 'plan.billing.sync'
  | 'twilio.repair'
  | 'retell.repair'
  | 'make.repair'
  | 'airtable.repair'
  | 'repair.undo'
  | 'client.welcome'
  | 'client.teardown.start'
  | 'client.teardown'
  | 'client.calls-pdf.delete'
  | 'featured.publish'
  | 'featured.unpublish'
  | 'go-live.stripe-prices'
  | 'go-live.kv-reset'
  | 'go-live.env-sync'
  | 'go-live.turnstile'
  | 'go-live.stripe-webhook'
  | 'firewall.apply'
  | 'ticket.status'
  | 'ticket.reply'
  | 'ticket.delete'
  | 'ticket.note'
  | 'ticket.follow-up'
  // A2P registration: the step id and a SID-only summary, never a field value.
  | 'a2p.step'
  | 'a2p.intake'
  // Close on a call: the order action and its outcome, never a card, an email body or an EIN.
  | 'close.order'
  | 'close.convert'
  // Site builds (2026-11-27): a trade mockup filled from a lead, cleared back to its default, or
  // promoted to a client; an unpaid promoted client removed. Slugs and lead ids, never the details.
  | 'mockup.start'
  | 'mockup.clear'
  | 'mockup.promote'
  | 'client.remove-unpaid'
  // A call recording attached to an agreement: the order id only, never the file name.
  | 'agreement.recording'
  // L11: JDD verified a site's Search Console property. The property URL only, never an email.
  | 'search-console.verify'
  // D1 (2026-11-16): the same setup, run automatically after a Deploy, with no owner added.
  | 'search-console.auto-verify'
  // Phase 3: a Search Console proposal decided. The proposal id and the decision only.
  | 'search-console.decide'
  // A file kept on, or removed from, a lead (lib/leadFiles.ts). Ids and sizes only, never the
  // file's name: a name can carry a prospect's name. Logged under the slug "leads".
  | 'lead.file.add'
  | 'lead.file.remove'
  | 'lead.files.purge'
  // Cold email (2026-11-28, lib/coldEmail). Lead and template ids, versions, the provider's
  // Message-ID and the recipient's DOMAIN only: never a body, a subject, a full address or a password.
  | 'coldmail.send'
  | 'coldmail.test'
  | 'coldmail.template.save'
  | 'coldmail.template.archive'
  | 'coldmail.settings'
  | 'coldmail.asset'
  | 'coldmail.suppress'
  | 'coldmail.unsuppress';

export interface AuditEntry {
  /** ISO timestamp. */
  ts: string;
  /** Base client slug (the clients/{slug} folder). */
  slug: string;
  /** Provisioning slug of the specific site, for enterprise clients. */
  siteSlug?: string;
  action: AuditAction;
  ok: boolean;
  /** One line, already human-readable — the activity feed renders this verbatim. */
  summary: string;
  /**
   * Structured extras. Key NAMES only, never values: this file is plaintext on disk
   * and an env value here would defeat the point of masking them in the UI.
   */
  detail?: Record<string, unknown>;
}

/**
 * Append one entry. Best-effort by design — a failed audit write must never fail the
 * operation it was recording, so every error is swallowed.
 *
 * Deliberately a plain O_APPEND write rather than state.ts's tmp+rename dance: that
 * pattern protects a whole-file rewrite from truncation, whereas a single-line append
 * from one process is already the safer primitive.
 */
export function appendAudit(entry: Omit<AuditEntry, 'ts'> & { ts?: string }): void {
  try {
    mkdirSync(STATE_DIR, { recursive: true });
    rotateIfLarge();
    const line = JSON.stringify({ ts: new Date().toISOString(), ...entry });
    appendFileSync(AUDIT_FILE, `${line}\n`, 'utf8');
  } catch {
    // Intentionally silent — see the doc comment.
  }
}

/** Trim to the most recent KEEP_LINES once the file grows past MAX_BYTES. */
function rotateIfLarge(): void {
  try {
    if (!existsSync(AUDIT_FILE) || statSync(AUDIT_FILE).size <= MAX_BYTES) return;
    const kept = readFileSync(AUDIT_FILE, 'utf8').split('\n').filter(Boolean).slice(-KEEP_LINES);
    const tmp = resolve(STATE_DIR, `audit.${process.pid}.tmp`);
    writeFileSync(tmp, `${kept.join('\n')}\n`, 'utf8');
    renameSync(tmp, AUDIT_FILE);
  } catch {
    // A failed rotation just means the file stays long.
  }
}

/**
 * Read entries newest-first, optionally for one client. Tolerates malformed lines so a
 * single truncated write can't blank the whole feed.
 */
export function readAudit({ slug, limit = 20 }: { slug?: string; limit?: number } = {}): AuditEntry[] {
  try {
    if (!existsSync(AUDIT_FILE)) return [];
    const out: AuditEntry[] = [];
    for (const line of readFileSync(AUDIT_FILE, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const entry = JSON.parse(line) as AuditEntry;
        if (!slug || entry.slug === slug) out.push(entry);
      } catch {
        // Skip an unparseable line rather than failing the read.
      }
    }
    return out.reverse().slice(0, limit);
  } catch {
    return [];
  }
}
