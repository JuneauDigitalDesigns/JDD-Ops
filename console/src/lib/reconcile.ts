import 'server-only';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { sortFindings, vercelAppHost, type Finding, type ReconcileResult } from '@jdd/schema';
import type { PortalAccount } from '@jdd/schema';
import type { ClientContext, SiteInfo } from './types';
import { siteDirFor } from './clients';
import { loadVercelSync } from './vercelSync';
import {
  loadCloudflareCredentials,
  loadVercelCredentials,
  loadRetellApiKey,
  loadMakeApiKey,
  loadTeardownCredentials,
} from './opsSecrets';
import { probeUrl } from './probe';
import { resolveLiveUrl } from './manageSites';
import { checkCanonical } from './canonicalCheck';
import { loadProvisionedFields } from './provisionedFields';
import { loadReconcileProbes } from './reconcileProbes';
import { loadCallBackup } from './callBackup';
import { accountStoreConfigured, getAccount } from './accountStore';
import { clientRecordsConfigured, getClientRecordBySlug } from './clientRecord';
import { reconcileBilling, type SubscriptionHealth } from './reconcileBilling';
import { portalSignalFindings } from './portalSignals';

/**
 * The reconcile engine: ask every vendor what is true, and report where that differs from
 * what we intended.
 *
 * ── Two rules this file exists to keep ──────────────────────────────────────
 *
 * 1. RUNS PER SITE. An enterprise client is 2–3 sites, each with its own Retell agent and
 *    Twilio number, sharing one Airtable base and one portal account. A per-client sweep
 *    would check site 1 and never look at sites 2 and 3 — which is worse than not checking
 *    at all, because the screen would say it had.
 *
 * 2. ENV DRIFT IS NOT HERE. Resolving it costs one Vercel request PER KEY per site;
 *    attention.ts documents that as exactly why drift is a button rather than something
 *    that fires on page load. A launch sweep that pulled it would be hundreds of requests
 *    to paint a screen you open constantly. It stays an explicit action.
 *
 * Everything a probe cannot determine becomes an `unknown` finding rather than silence.
 * Silence is indistinguishable from health, and this whole engine exists because things
 * were failing silently.
 */

export interface ReconcileOptions {
  /** Skip vendors whose credentials are absent instead of emitting `unknown` for each. */
  quiet?: boolean;
}

/** One site's derived money facts. */
export interface SiteMoney {
  siteSlug: string;
  plan: string;
  status: string | null;
  amountCents: number | null;
  currentPeriodEnd: number | null;
}

/**
 * A sweep, plus the derived money facts the Account phase and the stage rules read.
 *
 * These live in the CACHE, not on the client record: Stripe owns them and a copy on the
 * record would be a second source of truth that silently goes stale. Cached beside the
 * findings they were gathered with, they inherit the same `checkedAt`, so the UI can always
 * say how old the number it is showing actually is.
 */
export interface ClientReconcileResult extends ReconcileResult {
  subscriptionHealth: SubscriptionHealth;
  money: SiteMoney[];
}

/** Read `agent-prompt.txt` for a site, or null when there isn't one. */
function promptOnDisk(baseSlug: string, siteCount: number, index: number): string | null {
  const dir = siteDirFor(baseSlug, siteCount, index);
  const path = resolve(dir, 'agent-prompt.txt');
  if (!existsSync(path)) return null;
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

/**
 * The canonical the site's repo ships: `seo.canonical` in clients/{slug}/repo/src/data/site.ts,
 * read with the same extractor the export uses. `undefined` when there is no readable copy, so
 * the check falls back to clients/{slug}/site.ts; '' when the repo has none.
 */
async function shippedCanonical(baseSlug: string, siteCount: number, index: number): Promise<string | null | undefined> {
  const file = resolve(siteDirFor(baseSlug, siteCount, index), 'repo', 'src', 'data', 'site.ts');
  if (!existsSync(file)) return undefined;
  try {
    const content = (await loadProvisionedFields()).extractContentObject(readFileSync(file, 'utf8'));
    if (!content) return undefined;
    const value = (content.seo as { canonical?: unknown } | undefined)?.canonical;
    return typeof value === 'string' ? value : null;
  } catch {
    return undefined;
  }
}

function f(finding: Finding): Finding {
  return finding;
}

/**
 * Disk first, then the client record. See the call site for why the fallback matters.
 *
 * `resolved` reports whether an owning email was found at all, separately from whether the
 * account exists. Without that distinction the caller cannot tell "this client has no
 * portal record" from "I don't know where to look", and would state the first while meaning
 * the second.
 */
async function resolvePortalAccount(
  ctx: ClientContext,
): Promise<{ account: PortalAccount | null; resolved: boolean }> {
  const fromDisk = ctx.sites[0]?.env.PORTAL_ACCOUNT_EMAIL ?? null;
  if (fromDisk) {
    return { account: await getAccount(fromDisk).catch(() => null), resolved: true };
  }
  if (!clientRecordsConfigured()) return { account: null, resolved: false };

  const record = await getClientRecordBySlug(ctx.slug).catch(() => null);
  if (!record?.email) return { account: null, resolved: false };
  return { account: await getAccount(record.email).catch(() => null), resolved: true };
}

/**
 * Sweep one client across every vendor.
 *
 * Vendor sections are independent and each swallows its own failures, so one dead API
 * degrades that section to `unknown` instead of aborting the others. `unreachable` names
 * the vendors that went dark, which is how the UI distinguishes "checked, fine" from
 * "never got an answer".
 */
export async function reconcileClient(
  ctx: ClientContext,
  opts: ReconcileOptions = {},
): Promise<ClientReconcileResult> {
  const checkedAt = Date.now();
  const findings: Finding[] = [];
  const unreachable = new Set<string>();

  const probes = await loadReconcileProbes();
  const vercelConfigured = loadVercelCredentials();
  const vercel = vercelConfigured ? await loadVercelSync().catch(() => null) : null;
  const retellKey = loadRetellApiKey();
  const makeKey = loadMakeApiKey();
  const { twilioAccountSid, twilioAuthToken, twilioMessagingServiceSid, airtableApiKey } =
    loadTeardownCredentials();

  const siteCount = ctx.sites.length;
  const sharedBase = ctx.isEnterprise;

  /**
   * The portal account, fetched ONCE per client rather than per site.
   *
   * An enterprise client's sites all live on one account record, so fetching inside the
   * loop would make three KV round-trips to read the same object — and, worse, could see
   * three different versions of it mid-sweep.
   *
   * Two ways to find the owning email, in order:
   *
   * 1. `PORTAL_ACCOUNT_EMAIL` in `.env.local`, written by onboard.js at link time.
   * 2. The client record's `email`.
   *
   * The fallback is not optional. Reading only (1) reported "no portal record" for every
   * client here: the two real ones have no `.env.local` at all (they aren't provisioned
   * yet) and the one provisioned fixture predates that variable. All three have perfectly
   * good account records. This is the client record earning its keep — it is keyed on the
   * email precisely so a question like this doesn't depend on a file that may not exist.
   */
  const owner = accountStoreConfigured()
    ? await resolvePortalAccount(ctx).catch(() => ({ account: null, resolved: false }))
    : { account: null, resolved: false };
  const account = owner.account;

  /** Worst subscription health across the client's sites — what the stage rules read. */
  let health: SubscriptionHealth = null;
  const money: SiteMoney[] = [];

  for (let i = 0; i < siteCount; i++) {
    const site = ctx.sites[i];

    // Billing is per SITE, because an enterprise client can have one site cancelling while
    // the others are fine — collapsing them would hide the one you need to act on.
    const portalSite = account?.sites.find((s) => s.slug === site.slug) ?? null;
    const billing = await reconcileBilling(account, portalSite, site.slug, owner.resolved);
    findings.push(...billing.findings);

    // What the client themselves changed. Cheap — KV reads only, no vendor APIs — so it
    // runs on every sweep rather than sitting behind a button.
    findings.push(
      ...(await portalSignalFindings({ slug: ctx.slug, site, account, portalSite, isWebOnly: ctx.isWebOnly }).catch(() => [])),
    );
    if (portalSite) {
      money.push({
        siteSlug: site.slug,
        plan: portalSite.plan,
        status: billing.status,
        amountCents: billing.amountCents,
        currentPeriodEnd: billing.currentPeriodEnd,
      });
    }

    // 'trouble' outranks 'active'; 'ended' only wins if nothing is live. One failing
    // subscription on a multi-site client should make the whole relationship at-risk.
    if (billing.health === 'trouble') health = 'trouble';
    else if (billing.health === 'active' && health !== 'trouble') health = 'active';
    else if (billing.health === 'ended' && health === null) health = 'ended';

    await reconcileSite({
      ctx,
      site,
      index: i,
      siteCount,
      sharedBase,
      findings,
      unreachable,
      probes,
      vercel,
      vercelConfigured,
      retellKey,
      makeKey,
      twilioAccountSid,
      twilioAuthToken,
      twilioMessagingServiceSid,
      airtableApiKey,
      quiet: opts.quiet ?? false,
    });
  }

  return {
    slug: ctx.slug,
    checkedAt,
    findings: sortFindings(findings),
    unreachable: [...unreachable],
    subscriptionHealth: health,
    money,
  };
}

interface SiteSweepArgs {
  ctx: ClientContext;
  site: SiteInfo;
  index: number;
  siteCount: number;
  sharedBase: boolean;
  findings: Finding[];
  unreachable: Set<string>;
  probes: Awaited<ReturnType<typeof loadReconcileProbes>>;
  vercel: Awaited<ReturnType<typeof loadVercelSync>> | null;
  vercelConfigured: boolean;
  retellKey: string | null;
  makeKey: string | null;
  twilioAccountSid: string | null;
  twilioAuthToken: string | null;
  twilioMessagingServiceSid: string | null;
  airtableApiKey: string | null;
  quiet: boolean;
}

/**
 * Is this site supposed to be serving traffic yet?
 *
 * Everything about a live site — no domain, not answering, no deploy — is the NORMAL state
 * of one that hasn't been provisioned. Reporting those as problems would fire on every
 * client mid-build, and attention.ts already learned where that ends: "a warning that is
 * always on is wallpaper". Both current clients sit at `ready`/`needs-build`, so without
 * this gate the very first sweep flags them and keeps flagging them until launch day.
 *
 * The floor is `provisioned` — the point at which onboard.js has created the Vercel project
 * and pushed. Before that, silence is the correct output.
 */
function expectedLive(ctx: ClientContext): boolean {
  return (
    ctx.detectedStatus === 'provisioned' ||
    ctx.detectedStatus === 'portal-pending' ||
    ctx.detectedStatus === 'live'
  );
}

async function reconcileSite(a: SiteSweepArgs): Promise<void> {
  const { site, findings, unreachable, probes, quiet } = a;
  const siteSlug = site.slug;
  /**
   * The voice stack is gated on the receptionist mode, NEVER on the plan.
   *
   * This was `plan === 'starter'`, which stopped being true at the 2026-10-12 reprice: every
   * tier now includes the receptionist, and what decides whether a client has one is
   * `receptionistMode`. The stale test meant the reconcile engine silently skipped EVERY voice
   * and Airtable check for every Starter client who kept their receptionist — the exact
   * failure mode this engine exists to catch, hidden by the engine itself.
   */
  const isWebOnly = a.ctx.isWebOnly;
  const shouldBeLive = expectedLive(a.ctx);

  /**
   * The host Vercel actually serves this site on. Set inside the Vercel block below and
   * handed to the voice checks, which compare the Twilio voiceUrl against it rather than
   * against a host recomputed from the slug — see voiceUrlForHost in reconcile-probes.js
   * for why that transform can't be trusted.
   */
  let liveHost: string | null = null;

  // ── Site: deploy, domain, reachability ────────────────────────────────────
  if (a.vercel && shouldBeLive) {
    const [deploy, domains] = await Promise.all([
      a.vercel.listDeployments(siteSlug, { limit: 1 }).then((r) => r.deployments[0] ?? null).catch(() => null),
      a.vercel.listProjectDomains(siteSlug).catch(() => null),
    ]);

    if (deploy?.state === 'ERROR') {
      findings.push(
        f({
          id: 'vercel.deployFailed',
          severity: 'red',
          area: 'site',
          siteSlug,
          title: 'Last deploy failed',
          detail:
            'The most recent production build errored, so the live site is whatever shipped before it. ' +
            'Open the build log, fix the error, and redeploy.',
          actual: deploy.inspectorUrl ?? 'ERROR',
        }),
      );
    }

    // `ok: false` carries a REASON — "Vercel project does not exist yet" is a different
    // problem from "the project is there and has no domain". Collapsing both into "no URL"
    // threw away the informative half and understated a missing project as a domain gap.
    if (domains && !domains.ok) {
      findings.push(
        f({
          id: 'vercel.projectMissing',
          severity: 'red',
          area: 'site',
          siteSlug,
          title: 'Vercel project not reachable',
          detail:
            `Vercel could not resolve the project for this site: ${domains.reason ?? 'unknown reason'}. ` +
            'The client is past provisioning, so it should exist — check the project name, or that the ' +
            'token is scoped to the team that owns it.',
          expected: siteSlug,
          actual: domains.reason ?? '(no reason given)',
        }),
      );
    }

    const resolved = resolveLiveUrl(domains?.ok ? domains.domains : [], site.canonical);
    liveHost = resolved.url ? resolved.url.replace(/^https?:\/\//, '').replace(/\/$/, '') : null;
    if (resolved.url) {
      const http = await probeUrl(resolved.url);
      if (http && http.ok === false) {
        findings.push(
          f({
            id: 'site.down',
            severity: 'red',
            area: 'site',
            siteSlug,
            title: `Site not answering (${http.status ?? 'unreachable'})`,
            detail: `A request to ${resolved.url} did not return a healthy response.`,
            expected: '200',
            actual: String(http.status ?? 'unreachable'),
          }),
        );
      }
    } else if (domains?.ok) {
      // Only meaningful once the project exists — otherwise vercel.projectMissing already
      // said the more useful thing and this would just be a second row for one cause.
      findings.push(
        f({
          id: 'site.noUrl',
          severity: 'amber',
          area: 'site',
          siteSlug,
          title: 'No live URL resolved',
          detail:
            'The Vercel project exists but has no attached domain, and site.ts has no canonical, ' +
            'so there is nothing to probe. Attach a domain, or fill in seo.canonical.',
        }),
      );
    }

    // ── The canonical: a domain this project actually serves (lib/canonicalCheck.ts) ──
    // Reuses the domain list fetched above; no Vercel call of its own. `ok: null` (no project,
    // no domain) adds nothing: vercel.projectMissing and site.noUrl already say why.
    const canonical = checkCanonical({
      slug: a.ctx.slug,
      siteSlug,
      shipped: await shippedCanonical(a.ctx.slug, a.siteCount, a.index),
      intake: site.canonical,
      domains,
    });
    if (canonical.finding) findings.push(f(canonical.finding));

    // A domain attached but never verified serves nothing. Vercel reports both separately.
    for (const d of domains?.ok ? domains.domains : []) {
      if (d.verified === false) {
        findings.push(
          f({
            id: `domain.unverified:${d.name}`,
            severity: 'red',
            area: 'site',
            siteSlug,
            title: `Domain ${d.name} is not verified`,
            detail:
              'The domain is attached to the Vercel project but ownership has not been confirmed, so it will not serve. ' +
              'Add the DNS records Vercel is asking for, then verify.',
            actual: 'unverified',
          }),
        );
      }
    }

    // Web Analytics collection state, from scripts/audit-analytics.js. Enabling it is a
    // dashboard-only action — the API exposes the state but offers no setter — so this can
    // only ever tell you which project to go and fix. Amber, not red: nothing is broken for
    // the client, but their Traffic tab will be empty and the cause is invisible from it.
    const analytics = await a.vercel.getProjectAnalytics(siteSlug).catch(() => null);
    if (analytics?.analyticsEnabled === false) {
      findings.push(
        f({
          id: 'vercel.analyticsOff',
          severity: 'amber',
          area: 'site',
          siteSlug,
          title: 'Web Analytics is not collecting',
          detail:
            'The portal’s Traffic tab reads Vercel Web Analytics, so it will stay empty until this is ' +
            'switched on — and nothing in the portal explains why. Vercel → this project → Analytics → ' +
            'Enable. There is no API for it.',
        }),
      );
    } else if (analytics && analytics.analyticsEnabled === null && !quiet) {
      findings.push(
        unknownFinding(
          'vercel.analyticsUnchecked',
          'site',
          siteSlug,
          'Web Analytics state unknown',
          `Could not determine whether analytics is collecting: ${analytics.reason ?? 'no reason given'}.`,
        ),
      );
    }

    // Registrar expiry — only knowable for domains bought through Vercel. Anything else is
    // genuinely unknown, and saying so beats implying it was checked.
    const primary = (domains?.ok ? domains.domains : []).find((d) => d.verified)?.name ?? null;
    if (primary && !primary.endsWith('.vercel.app')) {
      const { token, teamId } = vercelCreds();
      const expiry = await probes.probeDomainExpiry({ token, teamId, domain: primary });
      if (expiry.expiresAt) {
        const daysLeft = Math.floor((expiry.expiresAt - Date.now()) / 86_400_000);
        if (daysLeft <= 30) {
          findings.push(
            f({
              id: 'domain.expiring',
              severity: daysLeft <= 7 ? 'red' : 'amber',
              area: 'site',
              siteSlug,
              title: `${primary} expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
              detail:
                'A lapsed registration takes the site down completely and is slow to undo. ' +
                (expiry.renewalDisabled ? 'Auto-renew is OFF.' : 'Confirm auto-renew is on.'),
              actual: new Date(expiry.expiresAt).toISOString().slice(0, 10),
            }),
          );
        }
      }
    }

    // ── The lead form's human check: every host on the site's Turnstile widget ──
    // A host the widget doesn't list makes Cloudflare refuse to render it there, so leads from
    // it arrive unchecked and no AI call is placed for them. Every tier has a lead form.
    const siteKey = site.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey) {
      findings.push(
        f({
          id: 'turnstile.noSiteKey',
          severity: 'amber',
          area: 'leads',
          siteSlug,
          title: 'Lead form has no human check',
          detail:
            'This site has no NEXT_PUBLIC_TURNSTILE_SITE_KEY, so its lead form renders no Turnstile check. Leads still ' +
            'arrive, but no AI call is placed for any of them. Re-run onboarding for this client to assign a widget.',
        }),
      );
    } else {
      const cf = loadCloudflareCredentials();
      const ts = await probes.probeTurnstileHostnames({
        token: cf?.token ?? null,
        accountId: cf?.accountId ?? null,
        siteKey,
        vercelHost: vercelAppHost(siteSlug),
        domains: domains?.ok ? domains.domains.map((d) => d.name) : [],
      });
      if (!ts.checked) {
        if (!quiet) {
          findings.push(
            unknownFinding(
              'turnstile.unchecked',
              'leads',
              siteSlug,
              'Turnstile hostnames not checked',
              'No CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID in jdd-ops/.env, or Cloudflare could not be read.',
            ),
          );
        }
      } else if (ts.missing?.length) {
        const names = ts.missing.join(', ');
        findings.push(
          f({
            id: 'turnstile.missingHostnames',
            severity: 'red',
            area: 'leads',
            siteSlug,
            title: ts.siteKeyKnown ? `${names} not on the lead form's Turnstile widget` : "The lead form's Turnstile widget is gone",
            detail: ts.siteKeyKnown
              ? `Cloudflare won't show the human check on ${names}, so leads from there arrive unchecked and no AI call ` +
                'is placed for them. Adding the hostname to the widget fixes it at once; nothing is rebuilt.'
              : `The site key this site renders (${siteKey}) isn't any of the pool's widgets, so the human check runs ` +
                'nowhere: leads arrive, no AI call is placed. Re-run onboarding for this client to assign one.',
            actual: names,
            ...(ts.siteKeyKnown
              ? {
                  fix: {
                    route: '/api/manage/repair',
                    body: { slug: a.ctx.slug, siteSlug, action: 'turnstile.hostnames' },
                    label: `Add ${names}`,
                  },
                }
              : {}),
          }),
        );
      }
    }
  } else if (!a.vercel && shouldBeLive && !quiet) {
    // Only `unknown` when we WANTED an answer. A pre-provisioning client with no Vercel
    // token isn't an unanswered question, it's a question that doesn't apply yet.
    unreachable.add('vercel');
    findings.push(
      unknownFinding('vercel.unchecked', 'site', siteSlug, 'Vercel not checked', 'No VERCEL_TOKEN in jdd-ops/.env, so deploy state, domains and reachability are unknown.'),
    );
  }

  // ── Voice: Twilio + Retell + Make. Web-only has none of it by design. ─────
  if (!isWebOnly) {
    await reconcileVoice(a, siteSlug, liveHost);
  }

  // ── Airtable ──────────────────────────────────────────────────────────────
  const baseId = site.env.AIRTABLE_BASE_ID;
  if (!isWebOnly && baseId) {
    const air = await probes.probeAirtableBase({
      apiKey: a.airtableApiKey,
      baseId,
      needsSiteColumn: a.sharedBase,
    });
    if (!air.checked) {
      unreachable.add('airtable');
      if (!quiet) {
        findings.push(unknownFinding('airtable.unchecked', 'leads', siteSlug, 'Airtable not checked', 'No AIRTABLE_API_KEY, or the base could not be read.'));
      }
    } else if (air.exists === false) {
      findings.push(
        f({
          id: 'airtable.missing',
          severity: 'red',
          area: 'leads',
          siteSlug,
          title: 'Airtable base is gone',
          detail: `AIRTABLE_BASE_ID points at ${baseId}, which no longer exists. Call logging is writing nowhere.`,
          actual: baseId,
        }),
      );
    } else {
      if (air.hasCallLog === false) {
        findings.push(
          f({
            id: 'airtable.noCallLog',
            severity: 'red',
            area: 'leads',
            siteSlug,
            title: 'Call Log table missing',
            detail:
              'The base exists but has no "Call Log" table, so the post-call scenario has nowhere to ' +
              'write and every completed call is being dropped. Recreating it is additive — no existing ' +
              'data is touched — but calls that failed to log while it was missing are gone.',
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'airtable.callLog' },
              label: 'Create the Call Log table',
            },
          }),
        );
      }
      if (air.missingColumns?.length) {
        const names = air.missingColumns.map((n) => `"${n}"`).join(', ');
        findings.push(
          f({
            id: 'airtable.missingColumns',
            severity: 'red',
            area: 'leads',
            siteSlug,
            title: `Call Log is missing ${air.missingColumns.length === 1 ? 'a column' : 'columns'}`,
            detail:
              `The Call Log has no ${names} column, so the post-call scenario's value for it is dropped from ` +
              'every logged call, and re-running onboarding for this client refuses. Adding it is additive — ' +
              'no existing column or row is touched; rows already logged stay empty in it.',
            actual: air.missingColumns.join(', '),
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'airtable.columns' },
              label: `Add ${names}`,
            },
          }),
        );
      }
      if (air.needsSiteColumn && air.hasSiteColumn === false) {
        findings.push(
          f({
            id: 'airtable.noSiteColumn',
            severity: 'amber',
            area: 'leads',
            siteSlug,
            title: 'Shared base has no Site column',
            detail:
              'Enterprise sites share one base and are kept apart by the Site column. Without it every site’s ' +
              'calls land in one undifferentiated table and the portal shows each client all of them. ' +
              'Adding it fixes calls from here on; rows already logged have no Site value and need a backfill.',
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'airtable.siteColumn' },
              label: 'Add the Site column',
            },
          }),
        );
      }
    }
  }
}

function vercelCreds(): { token: string | null; teamId: string | null } {
  return {
    token: process.env.VERCEL_TOKEN ?? null,
    teamId: process.env.VERCEL_TEAM_ID ?? null,
  };
}

function unknownFinding(
  id: string,
  area: Finding['area'],
  siteSlug: string,
  title: string,
  detail: string,
): Finding {
  return { id, severity: 'unknown', area, siteSlug, title, detail };
}

/** Twilio, Retell and Make — the three that carry a call from ringing to logged. */
async function reconcileVoice(
  a: SiteSweepArgs,
  siteSlug: string,
  liveHost: string | null,
): Promise<void> {
  const { site, findings, unreachable, probes, quiet } = a;

  // ── Twilio ────────────────────────────────────────────────────────────────
  const number = site.env.TWILIO_NUMBER;
  if (number) {
    const tw = await probes.probeTwilioNumber({
      accountSid: a.twilioAccountSid,
      authToken: a.twilioAuthToken,
      phoneNumber: number,
      liveHost,
      messagingServiceSid: a.twilioMessagingServiceSid,
      voiceKey: site.env.VOICE_ROUTE_KEY,
    });

    if (!tw.checked) {
      unreachable.add('twilio');
      if (!quiet) {
        findings.push(unknownFinding('twilio.unchecked', 'voice', siteSlug, 'Twilio not checked', 'No Twilio credentials in jdd-ops/.env, so number routing is unknown.'));
      }
    } else if (tw.exists === false) {
      findings.push(
        f({
          id: 'twilio.numberGone',
          severity: 'red',
          area: 'voice',
          siteSlug,
          title: 'Twilio number is no longer on the account',
          detail: `${number} is in .env.local but the master Twilio account does not own it. Inbound calls are going nowhere.`,
          actual: number,
        }),
      );
    } else {
      if (tw.voiceUrlMatches === false) {
        findings.push(
          f({
            id: 'twilio.voiceUrl',
            severity: 'red',
            area: 'voice',
            siteSlug,
            title: 'Number is pointed at the wrong voice webhook',
            detail:
              'Inbound calls hit this URL first; if it is wrong the human-first ring never happens and the ' +
              'caller gets nothing. This is set once at purchase and never re-checked, so a project rename breaks it silently.',
            expected: tw.expected ?? undefined,
            actual: tw.voiceUrl === tw.expected ? `${tw.voiceUrl} (without this site’s private key)` : (tw.voiceUrl ?? '(none)'),
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'twilio.voiceUrl' },
              label: 'Re-point voiceUrl',
            },
          }),
        );
      }

      // What rings if this site is down. Without it Twilio hangs up on the caller.
      const { probeCallBackup } = await loadCallBackup();
      const backup = await probeCallBackup({
        accountSid: a.twilioAccountSid,
        authToken: a.twilioAuthToken,
        phoneNumber: number,
        ownerPhone: site.env.CLIENT_FORWARD_PHONE,
      });
      if (backup.state === 'none' || backup.state === 'stale') {
        const none = backup.state === 'none';
        findings.push(
          f({
            id: 'twilio.callBackup',
            severity: 'amber',
            area: 'voice',
            siteSlug,
            title: none ? 'No call backup' : 'Call backup is out of date',
            detail: none
              ? 'If this site goes down, callers are cut off. The backup rings the owner’s phone instead.'
              : 'If this site goes down, calls no longer ring the owner’s current phone.',
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'twilio.callBackup' },
              label: none ? 'Set up' : 'Update',
            },
          }),
        );
      } else if (backup.state === null && !quiet) {
        findings.push(unknownFinding('twilio.callBackup', 'voice', siteSlug, 'Call backup not checked', backup.reason ?? 'Twilio did not answer.'));
      }

      // Proactive A2P check: the number exists but is not in the campaign's sender pool, so
      // its FIRST post-call text will 30034. inA2pPool is a tri-state — only act on an
      // explicit false, and stand down if it is already failing observably (below) so one
      // cause doesn't paint two red rows.
      const already30034 = !!(
        tw.recentSendErrors &&
        tw.recentSendErrors.codes.includes(30034) &&
        tw.recentSendErrors.latestErrored
      );
      if (tw.inA2pPool === false && !already30034) {
        findings.push(
          f({
            id: 'twilio.notInA2pPool',
            severity: 'red',
            area: 'voice',
            siteSlug,
            title: 'Number not in the A2P sender pool',
            detail:
              'This number is not in the Messaging Service that holds the approved A2P 10DLC campaign, so ' +
              'the first post-call text will fail with 30034 and every one after it — silently, since the ' +
              'scenario reports success. Add it in Twilio Console → Messaging → Services → your campaign’s ' +
              'service → Sender Pool.',
            actual: number,
          }),
        );
      }

      // Billed-but-undelivered SMS. The scenario reports success either way, so nothing
      // else in the stack can see this. Only a CURRENT failure is a red row: Twilio's log
      // isn't scoped to "since the fix", so 30034s from before a number joined the A2P pool
      // sit in the window and would otherwise report a resolved problem forever. The most
      // recent send is the live-health signal.
      const errs = tw.recentSendErrors;
      if (errs && errs.failed > 0 && errs.latestErrored) {
        const a2p = errs.codes.includes(30034);
        findings.push(
          f({
            id: 'twilio.smsFailing',
            severity: 'red',
            area: 'voice',
            siteSlug,
            title: a2p
              ? 'Post-call SMS failing — sender not registered (30034)'
              : `Post-call SMS failing (${errs.failed}/${errs.total} recent)`,
            detail: a2p
              ? 'Error 30034 means the number is not registered for A2P 10DLC. Twilio bills every attempt and ' +
                'delivers none of them, and the owner has no idea their alerts stopped. Registration is a ' +
                'submission-and-approval process in the Twilio console; it cannot be fixed from here.'
              : `${errs.failed} of the last ${errs.total} messages from this number errored (codes: ${errs.codes.join(', ')}).`,
            actual: errs.codes.join(', '),
          }),
        );
      }
    }
  }

  // ── Ring window vs voicemail race ─────────────────────────────────────────
  // Above ~20s the owner's carrier voicemail can answer the forward before Twilio times out;
  // Twilio scores that as answered (completed), so the Retell fallback never runs and the
  // caller lands in voicemail. Only flag an explicit high value — an unset var falls back to
  // the safe 15s default in voice.route.ts, which isn't a problem.
  const ring = Number.parseInt(site.env.CLIENT_FORWARD_RING_SECONDS ?? '', 10);
  if (Number.isFinite(ring) && ring > 20) {
    findings.push(
      f({
        id: 'twilio.ringWindow',
        severity: 'amber',
        area: 'voice',
        siteSlug,
        title: `Ring window ${ring}s can let voicemail beat Retell`,
        detail:
          'On no-answer the owner’s carrier voicemail can pick up before this timeout, which Twilio treats ' +
          'as answered — so the Retell fallback never runs and the caller sits in voicemail. Set ' +
          'CLIENT_FORWARD_RING_SECONDS to ~15 (below typical voicemail pickup) and redeploy.',
        expected: '≤ 20',
        actual: String(ring),
      }),
    );
  }

  // ── Retell ────────────────────────────────────────────────────────────────
  const agentId = site.env.RETELL_AGENT_ID;
  if (agentId) {
    const expectedWebhook = site.env.RETELL_POST_CALL_WEBHOOK_URL ?? null;
    const re = await probes.probeRetellAgent({
      apiKey: a.retellKey,
      agentId,
      promptOnDisk: promptOnDisk(a.ctx.slug, a.siteCount, a.index),
      expectedWebhookUrl: expectedWebhook,
    });

    if (!re.checked) {
      unreachable.add('retell');
      if (!quiet) {
        findings.push(unknownFinding('retell.unchecked', 'voice', siteSlug, 'Retell not checked', 'No RETELL_API_KEY, or the agent could not be read.'));
      }
    } else if (re.exists === false) {
      findings.push(
        f({
          id: 'retell.agentGone',
          severity: 'red',
          area: 'voice',
          siteSlug,
          title: 'Retell agent no longer exists',
          detail: `RETELL_AGENT_ID is ${agentId}, which Retell does not recognise. Unanswered calls have nothing to fall through to.`,
          actual: agentId,
        }),
      );
    } else {
      if (re.promptMatches === false) {
        findings.push(
          f({
            id: 'retell.promptDrift',
            severity: 'amber',
            area: 'voice',
            siteSlug,
            title: 'Live prompt differs from agent-prompt.txt',
            detail:
              'The agent is answering with something other than what is on disk — usually an edit made in the ' +
              'Retell dashboard. The console’s editor pushes from disk, so saving here would overwrite it. ' +
              'Compare the two before you push.',
          }),
        );
      }
      if (re.webhookMatches === false) {
        findings.push(
          f({
            id: 'retell.webhook',
            severity: 'red',
            area: 'voice',
            siteSlug,
            title: 'Post-call webhook is not the one we provisioned',
            detail:
              'Completed calls POST here. If it does not match the Make clone we created, calls stop reaching ' +
              'Airtable and the owner stops getting alerts — while every call still connects normally.',
            expected: expectedWebhook ?? undefined,
            actual: re.webhookUrl ?? '(none)',
            fix: {
              route: '/api/manage/repair',
              body: { slug: a.ctx.slug, siteSlug, action: 'retell.webhook' },
              label: 'Re-point the webhook',
            },
          }),
        );
      }
    }
  }

  // ── Make ──────────────────────────────────────────────────────────────────
  const webhookUrl = site.env.RETELL_POST_CALL_WEBHOOK_URL;
  if (webhookUrl) {
    const mk = await probes.probeMakeScenario({
      apiKey: a.makeKey,
      zone: 'https://us2.make.com/api/v2',
      webhookUrl,
    });

    if (!mk.checked) {
      unreachable.add('make');
      if (!quiet) {
        findings.push(unknownFinding('make.unchecked', 'leads', siteSlug, 'Make not checked', 'No MAKE_API_KEY, so the post-call scenario state is unknown.'));
      }
    } else if (mk.scenarioId === null) {
      findings.push(
        f({
          id: 'make.scenarioGone',
          severity: 'red',
          area: 'leads',
          siteSlug,
          title: 'Post-call scenario not found',
          detail:
            'No Make scenario owns the webhook in .env.local, so the clone was deleted or its hook changed. ' +
            'Calls connect and are never logged.',
          actual: webhookUrl,
        }),
      );
    } else if (mk.isActive === false) {
      findings.push(
        f({
          id: 'make.inactive',
          severity: 'red',
          area: 'leads',
          siteSlug,
          title: 'Post-call scenario is deactivated',
          detail:
            `Scenario ${mk.scenarioId} exists but is switched off. This is completely silent: calls still connect, ` +
            'the caller still gets an answer, and nothing reaches Airtable or the owner’s phone.',
          fix: {
            // scenarioId rides on the finding: it is resolved by matching the webhook URL
            // during the sweep and is written down nowhere else, so the repair route cannot
            // re-derive it on its own.
            route: '/api/manage/repair',
            body: { slug: a.ctx.slug, siteSlug, action: 'make.activate', scenarioId: mk.scenarioId },
            label: 'Reactivate the scenario',
          },
        }),
      );
    }
  }
}
