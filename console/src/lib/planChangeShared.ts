import { PLAN_RANK } from '@jdd/schema';
import type { ClientContext, Plan } from './types';

/**
 * The plan a client is really on for gating: a site with no receptionist is on the website plan,
 * even when its record still says Starter + declined (the legacy shape, D14). Pure, so the plan
 * control in the browser and the plan routes read one rule.
 */
export function effectivePlan(ctx: Pick<ClientContext, 'plan' | 'isWebOnly'>): Plan {
  return ctx.isWebOnly && ctx.plan !== 'enterprise' ? 'website' : ctx.plan;
}

/**
 * Shared guard: is this client's plan editable from the console at all?
 *
 * Only website → starter, website → growth and starter ↔ growth. onboard.js enforces `plan === 'enterprise'` ⟺ 2–3 sites, so
 * crossing into or out of enterprise means adding or removing whole client sites — a
 * provisioning operation, not a field edit. The stub context getClientContext returns for
 * a folder with no readable site.ts also reports `plan: 'growth'`, which must not be
 * mistaken for a real growth client.
 */
export function planEditError(ctx: ClientContext, target: Plan): string | null {
  const from = effectivePlan(ctx);
  if (!ctx.hasIntake) return `No readable site.ts at clients/${ctx.slug} — nothing to edit.`;
  if (ctx.isEnterprise || ctx.plan === 'enterprise') {
    return 'Enterprise plans are not editable here — the tier is tied to how many sites the client has.';
  }
  if (target === 'website') {
    // D7: a downgrade to website is operator-initiated, and keeps the past calls readable. That needs
    // PortalSite.callHistory, which the schema does not carry yet, so it is refused rather than
    // done in a way that would cut the client off from their calls.
    return 'Moving a client down to the website plan is not available from the console yet: it must keep their past calls readable first.';
  }
  if (target === 'enterprise') {
    return 'Upgrading to enterprise means provisioning additional sites — run onboard.js instead.';
  }
  if (ctx.sites.length !== 1) {
    return `Expected exactly 1 site for a ${ctx.plan} client, found ${ctx.sites.length}.`;
  }
  if (from === target) return `${ctx.slug} is already on the ${target} plan.`;
  if (PLAN_RANK[target] < PLAN_RANK[from] && from !== 'growth') {
    return `Only a growth client can be moved down here (${ctx.slug} is ${from}).`;
  }
  return null;
}
