/**
 * Build's three steps: Intake, Studio, Onboard (Xander, 2026-11-18).
 *
 * The onboarding runbook used to be its own tool at /c/{slug}/onboard. It is now step 3 of
 * Build, after Studio, and the top bar reads Build · Manage · Account.
 *
 * Two navigations, kept apart. These pills move between the three steps. The runbook's own
 * phase trail and Back/Next move between its phases, and Build's controls never step into them.
 *
 * Where you are:
 * - Intake or Studio is component state, as before (BuildWizard).
 * - Onboard is in the URL, `?step=onboard`, so a link, a reload and the browser's Back button all
 *   land on it. `&phase=<phaseId>` opens a given phase of the runbook.
 *
 * The gates:
 * - Studio opens from Intake only through "Approve · open Studio". Its pill never skips that.
 * - Onboard always opens, from its pill and from the Studio's Next (Xander, 2026-11-27; see
 *   ONBOARD_ALWAYS_OPEN). What used to keep it shut is said inside the step (onboardNotice).
 */

export const BUILD_STEPS = [
  { id: 'intake', label: 'Intake' },
  { id: 'studio', label: 'Studio' },
  { id: 'onboard', label: 'Onboard' },
  // A trade mockup's fourth step (Site Build and Promote, approved 2026-11-27, P1). On a mockup,
  // Onboard is the close wizard's Order, Terms and Payment, and Promote its Setup, SMS and Done.
  // Every other client has three steps: buildPills leaves this out.
  { id: 'promote', label: 'Promote' },
] as const;
export type BuildStepId = (typeof BUILD_STEPS)[number]['id'];
/** The step Intake or Studio: the part of Build that edits the site. */
export type SiteStepId = Exclude<BuildStepId, 'onboard' | 'promote'>;

export const INTAKE_STEP = BUILD_STEPS.findIndex((s) => s.id === 'intake');
export const STUDIO_STEP = BUILD_STEPS.findIndex((s) => s.id === 'studio');
export const ONBOARD_STEP = BUILD_STEPS.findIndex((s) => s.id === 'onboard');
export const PROMOTE_STEP = BUILD_STEPS.findIndex((s) => s.id === 'promote');

/** The query that opens Build on its Onboard step. */
export const STEP_PARAM = 'step';
export const PHASE_PARAM = 'phase';

type Query = URLSearchParams | Record<string, string | string[] | undefined> | null | undefined;

function toParams(query: Query): URLSearchParams {
  if (!query) return new URLSearchParams();
  if (query instanceof URLSearchParams) return new URLSearchParams(query);
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined) continue;
    for (const one of Array.isArray(v) ? v : [v]) p.append(k, one);
  }
  return p;
}

function withQuery(path: string, p: URLSearchParams): string {
  const qs = p.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Build's Onboard step for one client. Any other query is kept, which is how an old
 * /c/{slug}/onboard?phase=… link lands on the same phase.
 */
export function onboardHref(slug: string, query?: Query): string {
  const p = toParams(query);
  p.delete(STEP_PARAM);
  // `step` first, so the URL reads as what it is.
  const out = new URLSearchParams({ [STEP_PARAM]: 'onboard' });
  p.forEach((v, k) => out.append(k, v));
  return withQuery(`/c/${slug}/build`, out);
}

/** A trade mockup's Promote step. */
export function promoteHref(slug: string, query?: Query): string {
  const p = toParams(query);
  p.delete(STEP_PARAM);
  p.delete(PHASE_PARAM);
  const out = new URLSearchParams({ [STEP_PARAM]: 'promote' });
  p.forEach((v, k) => out.append(k, v));
  return withQuery(`/c/${slug}/build`, out);
}

/** Whether the URL asks for a mockup's Promote step. */
export function asksForPromote(query: Query): boolean {
  return toParams(query).get(STEP_PARAM) === 'promote';
}

/** The same Build URL with the Onboard step and its phase taken out. */
export function siteStepHref(pathname: string, query?: Query): string {
  const p = toParams(query);
  p.delete(STEP_PARAM);
  p.delete(PHASE_PARAM);
  return withQuery(pathname, p);
}

/** The same Onboard URL showing a different runbook phase. */
export function phaseHref(pathname: string, query: Query, phaseId: string): string {
  const p = toParams(query);
  p.set(STEP_PARAM, 'onboard');
  p.set(PHASE_PARAM, phaseId);
  return withQuery(pathname, p);
}

/** The client tools a link can name. Onboard is a step of Build, not a tool of its own. */
export type ClientTool = 'build' | 'onboard' | 'manage' | 'account';

export function toolHref(slug: string, tool: ClientTool): string {
  return tool === 'onboard' ? onboardHref(slug) : `/c/${slug}/${tool}`;
}

/** Whether the URL asks for the Onboard step. */
export function asksForOnboard(query: Query): boolean {
  return toParams(query).get(STEP_PARAM) === 'onboard';
}

export function phaseFrom(query: Query): string | null {
  return toParams(query).get(PHASE_PARAM) || null;
}

export type PillLook = 'active' | 'done' | 'open' | 'todo';

export interface Pill {
  id: BuildStepId;
  label: string;
  look: PillLook;
  clickable: boolean;
  /** Why it can't be opened, as its tooltip. Only for Onboard while the shell keeps it shut. */
  title?: string;
}

/**
 * What each pill shows and whether it opens, from where you are.
 *
 * `siteStep` is the Intake or Studio step Build is on, or was on before Onboard. Studio's pill
 * opens only when that is Studio: going back to where you were, never past the approval.
 */
export function buildPills({
  active, siteStep, onboard, promote = null,
}: {
  active: BuildStepId;
  siteStep: SiteStepId;
  onboard: { enabled: boolean; reason: string | null };
  /** A trade mockup's Promote step; null (every other client) leaves the pill out. */
  promote?: { enabled: boolean; reason: string | null } | null;
}): Pill[] {
  const at = BUILD_STEPS.findIndex((s) => s.id === active);
  const steps = promote ? BUILD_STEPS : BUILD_STEPS.filter((s) => s.id !== 'promote');
  return steps.map((s, i): Pill => {
    if (i === at) return { id: s.id, label: s.label, look: 'active', clickable: false };
    const gate = s.id === 'onboard' ? onboard : s.id === 'promote' ? promote : null;
    if (gate) {
      return gate.enabled
        ? { id: s.id, label: s.label, look: 'open', clickable: true }
        : { id: s.id, label: s.label, look: 'todo', clickable: false, ...(gate.reason ? { title: gate.reason } : {}) };
    }
    if (s.id === 'intake') return { id: s.id, label: s.label, look: 'done', clickable: true };
    // Studio, from Intake (ahead: only "Approve · open Studio" opens it) or from Onboard/Promote.
    const back = (active === 'onboard' || active === 'promote') && siteStep === 'studio';
    return { id: s.id, label: s.label, look: back ? 'done' : 'todo', clickable: back };
  });
}

/**
 * Onboard always opens (Xander, 2026-11-27): "Moving on to the next step shouldn't be gated by any
 * kind of action in the studio. I should always be able to move on to the next step. That also goes
 * for the mock-up ones as well." The Onboard pill and the Studio's Next button both use it, for a
 * client (the onboard.js runbook) and a trade mockup (the close wizard) alike.
 *
 * Nothing is unguarded by it: the runbook route and onboard.js still refuse to provision a client
 * awaiting payment or a mockup holding a lead (lib/mockups.ts provisioningRefusal). The step says so
 * inside it instead of keeping its door shut (onboardNotice).
 */
export const ONBOARD_ALWAYS_OPEN = { enabled: true, reason: null } as const;

/** The Studio's button to the right of Deploy that moves on to Onboard (Xander's word, 2026-11-27). */
export const NEXT_LABEL = 'Next';

/**
 * What a client's Onboard step says above the runbook, or null:
 * - the provisioning refusal, in the runbook's own words (a client promoted before payment);
 * - else why the shell would once have kept Onboard shut (no readable site.ts yet, or the client
 *   hasn't finished onboarding on the agency site).
 * A trade mockup's Onboard is the close wizard, or at rest the lead it is for: never a notice.
 */
export function onboardNotice(input: {
  isMockup: boolean;
  refusal: string | null;
  tool: { enabled: boolean; reason: string | null };
}): string | null {
  if (input.isMockup) return null;
  if (input.refusal) return input.refusal;
  return input.tool.enabled ? null : input.tool.reason;
}
