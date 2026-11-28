/**
 * The lead's activity trail (Xander, 2026-11-18: "every action taken across the lead card should be
 * recorded"). One place for what a change to a lead writes into its trail, so the PATCH route, the
 * other lead routes and test/lead-activity-coverage.test.mjs all hold to the same rules.
 *
 * Wording: NEW UI strings (console only, never seen by a client), listed in the PR. Statements, no
 * dashes. A trail line never carries a file's name (files keep their names on this machine only,
 * lib/leadFiles.ts).
 *
 * CLIENT-SAFE: pure, no I/O.
 */
import type { LeadSocialPage, LeadTask, QueuedLead } from './leadTypes';
import type { TaskOp } from './leadTasks';
import { LEAD_LABEL } from './lead-meta';
import { SOCIAL_PLATFORM_LABEL } from './leadSocialPages';
import { PLAN_LABELS } from '@jdd/schema';
import { colorPresetById } from '@/data/palette-presets';
import { FACT_LABEL } from './lead-sales-ui-copy';
import { dayLabel } from './meetingTime';

export type ActivityEntry = { kind: string; text: string };

const PLAN_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(PLAN_LABELS).map(([id, l]) => [id, l.name]),
);

/** NEW UI strings (2026-11-18). */
export const ACTIVITY_TEXT = {
  planSet: (plan: string) => `Plan set to ${PLAN_LABEL[plan] ?? plan}`,
  planCleared: 'Plan cleared',
  lostReason: (reason: string) => `Lost reason: ${reason}`,
  signupLinkCopied: (plan: string) => `Sign-up link copied (${PLAN_LABEL[plan] ?? plan})`,
  serviceAdded: (s: string) => `Service added: ${s}`,
  serviceRemoved: (s: string) => `Service removed: ${s}`,
  serviceRenamed: (a: string, b: string) => `Service renamed: "${a}" to "${b}"`,
  servicesReordered: 'Services reordered',
  scanItemRemoved: (what: string) => `Scanned item removed: ${what}`,
  scanItemRestored: (what: string) => `Scanned item restored: ${what}`,
  colorsSet: (preset: string) => `Colors set to ${preset}`,
  socialAdded: (platform: string) => `Social page added: ${platform}`,
  socialRemoved: (platform: string) => `Social page removed: ${platform}`,
  socialChanged: (platform: string) => `Social page link changed: ${platform}`,
  socialReordered: 'Social pages reordered',
  fileAttached: (kind: string, size: string) => `File attached (${kind}, ${size})`,
  noteImageAdded: (size: string) => `Image added to notes (${size})`,
  fileRemoved: 'File removed',
  starOn: 'Marked as a top contender',
  starOff: 'Top contender mark removed',
  previewImageUploaded: (size: string) => `Photo uploaded for the preview (${size})`,
  // The client's build intake added the website the card didn't have (lib/intakeWebsite.ts).
  websiteFromIntake: (url: string) => `Website added from the client intake: ${url}`,
  // The To do tab's tasks (2026-11-18, lib/leadTasks.ts), approved word for word.
  taskAdded: (task: string) => `Task added: ${task}`,
  taskEdited: (before: string, after: string) => `Task edited: "${before}" to "${after}"`,
  taskDeleted: (task: string) => `Task deleted: ${task}`,
  taskChecked: (task: string) => `Task checked off: ${task}`,
  taskReopened: (task: string) => `Task reopened: ${task}`,
  taskStarred: (task: string) => `Task starred: ${task}`,
  taskUnstarred: (task: string) => `Task unstarred: ${task}`,
  // Follow-up dates (calendar upgrade, 2026-11-27): NEW, waiting on approval.
  taskDated: (task: string, day: string) => `Follow-up date set: ${task} (${day})`,
  taskUndated: (task: string) => `Follow-up date cleared: ${task}`,
} as const;

/** The trail line for one To do change, or null when it changed nothing (lib/leadTasks.ts applyTaskOp). */
export function taskActivity(op: TaskOp['kind'], before: LeadTask | null, after: LeadTask | null): ActivityEntry | null {
  const line = (text: string): ActivityEntry => ({ kind: 'task', text });
  if (op === 'add') return after ? line(ACTIVITY_TEXT.taskAdded(after.text)) : null;
  if (op === 'delete') return before ? line(ACTIVITY_TEXT.taskDeleted(before.text)) : null;
  if (!before || !after) return null;
  if (op === 'edit') return before.text !== after.text ? line(ACTIVITY_TEXT.taskEdited(before.text, after.text)) : null;
  if (op === 'check') return !before.doneAt && after.doneAt ? line(ACTIVITY_TEXT.taskChecked(after.text)) : null;
  if (op === 'uncheck') return before.doneAt && !after.doneAt ? line(ACTIVITY_TEXT.taskReopened(after.text)) : null;
  if (op === 'star') return !before.starred && after.starred ? line(ACTIVITY_TEXT.taskStarred(after.text)) : null;
  if (op === 'unstar') return before.starred && !after.starred ? line(ACTIVITY_TEXT.taskUnstarred(after.text)) : null;
  if (op === 'date') {
    if (before.dueDay === after.dueDay) return null;
    return after.dueDay ? line(ACTIVITY_TEXT.taskDated(after.text, dayLabel(after.dueDay))) : line(ACTIVITY_TEXT.taskUndated(after.text));
  }
  return null;
}

/** The existing "{Field} corrected" line, for any field with a before and an after. */
export function corrected(label: string, before: unknown, after: unknown): ActivityEntry | null {
  const a = before === undefined || before === null || before === '' ? '—' : String(before);
  const b = after === undefined || after === null || after === '' ? '—' : String(after);
  return a === b ? null : { kind: 'field', text: `${label} corrected: "${a}" → "${b}"` };
}

/** The card's events that change nothing stored but are still actions on the lead. */
export const CARD_EVENTS = ['signup-link-copied'] as const;
export type CardEvent = (typeof CARD_EVENTS)[number];
export const isCardEvent = (v: unknown): v is CardEvent => (CARD_EVENTS as readonly unknown[]).includes(v);

const CONTACT_LABEL: Record<string, string> = { name: 'Name', businessName: 'Business', phone: 'Phone', email: 'Email', trade: 'Trade' };

/**
 * What a PATCH from the card writes into the trail for the fields the route itself handles: the
 * contact fields, the plan, the lost reason, a stage move, the notes and a card event. The sales
 * fields are lib/leadSalesInput.ts's, through the helpers below.
 */
export const SILENT_NOTE_EVERY_MS = 10 * 60 * 1000;

export function routeActivity(
  body: Record<string, unknown>,
  existing: QueuedLead,
  parsed: { notes: string | undefined; stage: string | undefined },
  now = Date.now(),
): ActivityEntry[] {
  const out: ActivityEntry[] = [];
  const old = existing as unknown as Record<string, unknown>;
  for (const key of Object.keys(CONTACT_LABEL)) {
    if (body[key] === undefined) continue;
    const e = corrected(CONTACT_LABEL[key], old[key], body[key]);
    if (e) out.push(e);
  }
  if (body.planInterest !== undefined && (body.planInterest ?? null) !== (existing.planInterest ?? null)) {
    out.push({ kind: 'plan', text: body.planInterest ? ACTIVITY_TEXT.planSet(String(body.planInterest)) : ACTIVITY_TEXT.planCleared });
  }
  const stageMoved = parsed.stage !== undefined && parsed.stage !== existing.stage;
  const reason = typeof body.lostReason === 'string' ? body.lostReason.trim() : '';
  if (stageMoved) {
    out.push({
      kind: 'stage',
      text: parsed.stage === 'lost' && reason ? `Marked Lost — ${reason}` : `Moved to ${LEAD_LABEL[parsed.stage as keyof typeof LEAD_LABEL] ?? parsed.stage}`,
    });
  } else if (reason && reason !== (existing.lostReason ?? '').trim()) {
    // The reason edited on its own, on a lead already in Lost.
    out.push({ kind: 'stage', text: ACTIVITY_TEXT.lostReason(reason) });
  }
  if (!stageMoved && parsed.notes !== undefined && parsed.notes !== existing.notes) {
    // The call script's autosave is silent so the trail isn't one line per keystroke pause: it
    // still records, at most once every ten minutes.
    const lastNote = [...(existing.activity ?? [])].reverse().find((a) => a.kind === 'note')?.at ?? 0;
    if (body.silent !== true || now - lastNote >= SILENT_NOTE_EVERY_MS) out.push({ kind: 'note', text: 'Notes updated' });
  }
  if (body.event === 'signup-link-copied') {
    out.push({ kind: 'link', text: ACTIVITY_TEXT.signupLinkCopied(existing.planInterest ?? '') });
  }
  return out;
}

const lower = (s: string) => s.toLowerCase();

/** What changed in a list of services: added, removed, renamed in place, or reordered. */
export function servicesActivity(before: string[], after: string[]): ActivityEntry[] {
  const has = (list: string[], s: string) => list.some((x) => lower(x) === lower(s));
  const added = after.filter((s) => !has(before, s));
  const removed = before.filter((s) => !has(after, s));
  // One out and one in at the same place is an edit of that service.
  if (added.length === 1 && removed.length === 1 && before.length === after.length) {
    return [{ kind: 'field', text: ACTIVITY_TEXT.serviceRenamed(removed[0], added[0]) }];
  }
  const out: ActivityEntry[] = [
    ...added.map((s) => ({ kind: 'field', text: ACTIVITY_TEXT.serviceAdded(s) })),
    ...removed.map((s) => ({ kind: 'field', text: ACTIVITY_TEXT.serviceRemoved(s) })),
  ];
  if (!out.length && before.join('\n') !== after.join('\n')) out.push({ kind: 'field', text: ACTIVITY_TEXT.servicesReordered });
  return out;
}

/** A scanned item's key (`fact:phone`, `service:Roof Repair`, `town:Kissimmee`) as the trail says it. */
function scanItemName(key: string): string {
  const [kind, ...rest] = key.split(':');
  const value = rest.join(':');
  return kind === 'fact' ? (FACT_LABEL[value] ?? value) : value;
}

export function dismissedActivity(before: string[], after: string[]): ActivityEntry[] {
  const b = new Set(before.map(lower));
  const a = new Set(after.map(lower));
  return [
    ...after.filter((k) => !b.has(lower(k))).map((k) => ({ kind: 'scan', text: ACTIVITY_TEXT.scanItemRemoved(scanItemName(k)) })),
    ...before.filter((k) => !a.has(lower(k))).map((k) => ({ kind: 'scan', text: ACTIVITY_TEXT.scanItemRestored(scanItemName(k)) })),
  ];
}

export function colorPresetActivity(before: string | undefined, after: string): ActivityEntry[] {
  if (before === after) return [];
  return [{ kind: 'field', text: ACTIVITY_TEXT.colorsSet(colorPresetById(after)?.preset.name ?? after) }];
}

/** Social pages added, removed, re-linked, or reordered. */
export function socialActivity(before: LeadSocialPage[], after: LeadSocialPage[]): ActivityEntry[] {
  const label = (p: LeadSocialPage) => SOCIAL_PLATFORM_LABEL[p.platform] ?? p.platform;
  const key = (p: LeadSocialPage) => `${p.platform}\n${p.url}`;
  const bKeys = before.map(key);
  const aKeys = after.map(key);
  const added = after.filter((p) => !bKeys.includes(key(p)));
  const removed = before.filter((p) => !aKeys.includes(key(p)));
  // The same count, one swapped for one on the same platform: its link was edited.
  if (added.length === 1 && removed.length === 1 && added[0].platform === removed[0].platform && before.length === after.length) {
    return [{ kind: 'field', text: ACTIVITY_TEXT.socialChanged(label(added[0])) }];
  }
  const out: ActivityEntry[] = [
    ...added.map((p) => ({ kind: 'field', text: ACTIVITY_TEXT.socialAdded(label(p)) })),
    ...removed.map((p) => ({ kind: 'field', text: ACTIVITY_TEXT.socialRemoved(label(p)) })),
  ];
  if (!out.length && bKeys.join('|') !== aKeys.join('|')) out.push({ kind: 'field', text: ACTIVITY_TEXT.socialReordered });
  return out;
}

/** "6 KB", "3.2 MB": a size as the trail says it. */
export function sizeText(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A file's kind as the trail says it, from its checked extension. */
export function fileKindText(ext: string): string {
  const e = ext.toLowerCase();
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(e)) return 'image';
  if (e === 'pdf') return 'PDF';
  if (['doc', 'docx'].includes(e)) return 'Word';
  if (['xls', 'xlsx'].includes(e)) return 'Excel';
  if (['ppt', 'pptx'].includes(e)) return 'PowerPoint';
  if (e === 'csv') return 'CSV';
  return 'text';
}
