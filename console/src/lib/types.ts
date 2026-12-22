// Shared types for the runbook console. Mirrors the shapes onboard.js reads/writes.

import type { ReceptionistMode, WebAddressManager } from '@jdd/schema';

import type { PortalPlan } from '@jdd/schema';

/** Every plan id, `website` included (schema v1.45.0). Labels come from PLAN_LABELS, never the id. */
export type Plan = PortalPlan;

export type { ReceptionistMode };

export interface SiteEnv {
  RETELL_AGENT_ID?: string;
  TWILIO_NUMBER?: string;
  CLIENT_FORWARD_PHONE?: string;
  CLIENT_FORWARD_RING_SECONDS?: string;
  AIRTABLE_BASE_ID?: string;
  AIRTABLE_SITE_TAG?: string;
  RETELL_POST_CALL_WEBHOOK_URL?: string;
  VERCEL_PROJECT_NAME?: string;
  LEAD_DELIVERY_MODE?: string;
  [k: string]: string | undefined;
}

/** One provisionable site: the whole client (starter/growth) or one enterprise site. */
export interface SiteInfo {
  slug: string; // provisioning slug — baseSlug, or baseSlug-N for enterprise
  brandName: string;
  brandShort: string | null;
  canonical: string | null;
  repoBuilt: boolean;
  env: SiteEnv;
  missingFields: string[];
  /**
   * The brand's accent colour from site.ts (brand.palette.accent). Surfaced so the client
   * index can wear each client's own colour — at 15–50 clients that is the cheapest way to
   * make a card recognisable before you've read a word of it. Null when there's no readable
   * site.ts or no palette.
   */
  accent: string | null;
  /**
   * `brand.phone` from site.ts — the number the deployed site actually advertises.
   *
   * Deliberately distinct from `env.TWILIO_NUMBER`, which is the number JDD bought. onboard.js
   * swaps the published number to the Twilio one only after the purchase succeeds, so the two
   * can legitimately disagree mid-provisioning — and for a long time they disagreed
   * permanently, which meant every real caller dialled the owner directly and bypassed
   * `/api/voice` entirely. Carried here so the roster can distinguish "number bought" from
   * "number published" rather than inferring the second from the first.
   */
  brandPhone: string | null;
  /**
   * Does the site actually advertise the number that was bought?
   *
   * Derived in clients.ts with `samePhone`, so "(407) 555-1212" and "+14075551212" count as one
   * line. Computed there rather than in run-plan.ts because @jdd/schema declares only an
   * `import` export condition, and a .ts module importing it cannot be loaded by the tsx test
   * runner. This is the single field `restingPhases` reads for the publish step.
   */
  numberPublished: boolean;
}

export type ClientStatus =
  | 'needs-build' // site repo(s) not exported/scaffolded yet
  | 'ready' // repo built, onboard.js not run (or incomplete)
  | 'provisioned' // infra created, lead-callback Make scenario not wired
  | 'portal-pending' // infra + callback done; portal + checkpoints remain
  | 'live' // fully onboarded and handed off
  | 'unknown';

/** Manual statuses the operator can set, in pipeline order. */
export const STATUS_ORDER: ClientStatus[] = [
  'needs-build',
  'ready',
  'provisioned',
  'portal-pending',
  'live',
];

export interface PendingOnboardingMeta {
  signerEmail: string;
  signerName: string;
  sessionId: string;
  plan: string;
  name: string;
  createdAt: number;
}

export interface ClientContext {
  slug: string; // base folder under clients/
  plan: Plan;
  brandName: string;
  isEnterprise: boolean;
  repoBuilt: boolean; // single: repo exists; enterprise: every site built
  detectedStatus: ClientStatus; // inferred from disk; the floor under any manual status
  schemaPath: string; // clients/{slug}/site.ts (relative to jdd-ops root)
  hasIntake: boolean;
  sites: SiteInfo[];
  /**
   * The client's receptionist activation choice, read from the intake. Undefined when the schema
   * predates the field (legacy CONTENT). The console never infers it.
   */
  receptionistMode?: ReceptionistMode;
  /**
   * Whether this client gets the site and nothing else. Mirrors onboard.js: it is the single
   * gate for the voice stack (agent, number, Airtable, call logging), replacing the stale
   * `plan === 'starter'` check. True for the `website` plan, and for the legacy shape Starter + receptionistMode 'declined'. Computed via
   * `@jdd/schema`'s `isWebOnly`, so there is one definition of the rule across the stack.
   */
  isWebOnly: boolean;
  /**
   * False when `receptionistMode` was absent from the intake. The UI shows the full stack (never
   * hides a paid-for service) but badges the mode "unverified", and a provisioning run must be
   * given a `--receptionist` mode because onboard.js refuses to guess (validateIntake fails).
   */
  receptionistModeVerified: boolean;
  /** "Who looks after your web address today?", from the intake's envelope (@jdd/schema v1.52.0). */
  webAddressManager?: WebAddressManager;
  /** Non-null when this client paid but hasn't submitted the wizard yet (KV-only, no disk). */
  pendingOnboarding?: PendingOnboardingMeta | null;
  /**
   * Non-null on a placeholder folder from a converted lead whose client hasn't onboarded on the
   * agency site yet. Unlike `pendingOnboarding` this client HAS a folder; it just has nothing
   * worth building. Set at request time by the manage layout from lib/onboardingGate, never
   * read off disk. `email` is where the welcome email goes.
   */
  awaitingOnboarding?: { email: string | null } | null;
  /**
   * A custom, externally-built site (not a JDD-template build) that we only *manage* from here.
   * Read from site.ts `_meta.externalManaged`. Its repo and Vercel env are owned elsewhere, so
   * the console must never push env or redeploy it — the Environment/Deployments sections gate
   * those actions on this flag. It is also treated as `live` on disk (see getClientContext),
   * since an externally-deployed site has no local `repo/` to make it look "needs-build".
   */
  externalManaged?: boolean;
  /**
   * A client promoted from a trade mockup before payment (site builds, 2026-11-27): the client
   * board's Awaiting payment chip and filter, and the order to watch. Read from site.ts
   * `_meta.awaitingPayment`; the conversion removes it when the payment clears.
   */
  awaitingPayment?: { orderId: string; since: string; mockup: string } | null;
  /** `_meta.promotedFrom` is on its site.ts: it was created by Promote from a trade mockup. */
  promotedFromMockup?: boolean;
  /**
   * Whether the client's own onboarding form has arrived from the agency site (lib/onboardingFormState.ts),
   * for a client that came through the funnel; null or absent for every other client. Set at request
   * time by the client layout, never read off disk.
   */
  onboardingForm?: 'waiting' | 'received' | null;
}

// ── Durable runbook state (runbook/.state/progress.json) ─────────────────────
export interface ClientState {
  status?: ClientStatus; // manual override; falls back to ClientContext.detectedStatus
  steps: Record<string, boolean>; // stepId → done
  /**
   * Manual sort position within its Kanban column. Fractional by design: a drop writes the
   * midpoint of its two new neighbours, so reordering touches exactly ONE client instead of
   * reindexing the whole column. Absent = never dragged; those sort last, alphabetically.
   */
  order?: number;
  updatedAt?: string;
}

export type RunbookState = Record<string, ClientState>;

// ── Whitelisted ops config (real context values surfaced to the UI) ──────────
// Only non-secret values that help an operator locate/place things. NEVER API keys/tokens.
export interface OpsConfig {
  retellPostCallWebhookUrl?: string; // jdd-ops/.env RETELL_POST_CALL_WEBHOOK_URL
  githubOrg?: string; // jdd-ops/.env GITHUB_ORG
  vercelTeamId?: string; // jdd-ops/.env VERCEL_TEAM_ID
  makePostCallMasterScenarioId?: string; // jdd-ops/.env MAKE_POST_CALL_MASTER_SCENARIO_ID
  twilioNotificationNumber?: string; // jdd-ops/.env TWILIO_NOTIFICATION_NUMBER (Account-lane sender)
  // Deliberately NO twilioPrimaryProfileSid. `node scripts/a2p-readiness.js` reads that SID AND
  // checks the profile's business type live; a key-presence field here would be a second, weaker
  // judge of the same fact that can read satisfied while the real check reads blocked.
  portalSignInUrl?: string; // agency NEXT_PUBLIC_CLERK_SIGN_IN_URL → absolute
  siteUrl?: string; // agency NEXT_PUBLIC_SITE_URL, no trailing slash
  /**
   * Which backing environment this console is wired to, derived from key PREFIXES and KV
   * HOST only (never values). `mixed` means the signals disagree, the bug class that sent
   * writes to the test KV while Clerk/Stripe were live.
   */
  envMode?: EnvMode;
  /** Per-signal readout behind envMode, for the banner. Non-secret labels only. */
  envSignals?: Array<{ label: string; signal: 'production' | 'test' | 'unknown' }>;
}

export type EnvMode = 'production' | 'test' | 'mixed';

