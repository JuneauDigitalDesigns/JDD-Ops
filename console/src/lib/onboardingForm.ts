import 'server-only';
import { cache } from 'react';
import { accountStoreConfigured, getAccount } from './accountStore';
import { clientRecordsConfigured, getClientRecordBySlug, listClientRecords } from './clientRecord';
import { onboardingFormState, type OnboardingFormState } from './onboardingFormState';
import type { ClientContext } from './types';

/**
 * The server side of lib/onboardingFormState.ts: reads the client record and the portal account
 * the rule needs. A console with no KV reports nothing, and so does any read that fails: the flag
 * informs, so it fails quiet rather than flagging every client.
 */

type Ctx = Pick<ClientContext, 'slug' | 'sites' | 'promotedFromMockup' | 'externalManaged'>;

const slugsOf = (ctx: Ctx) => [ctx.slug, ...ctx.sites.map((s) => s.slug)];

function configured(): boolean {
  return clientRecordsConfigured() && accountStoreConfigured();
}

/** One client, for its shell (memoised per request, like getOnboardingGate). */
export const onboardingFormFor = cache(async (ctx: Ctx): Promise<OnboardingFormState | null> => {
  if (ctx.externalManaged || !configured()) return null;
  try {
    const record = await getClientRecordBySlug(ctx.slug);
    if (!ctx.promotedFromMockup && !record?.leadId) return null;
    const account = record?.email ? await getAccount(record.email) : null;
    return onboardingFormState({ slugs: slugsOf(ctx), promoted: Boolean(ctx.promotedFromMockup), leadId: record?.leadId, account });
  } catch (e) {
    console.error('[onboardingForm] could not read', ctx.slug, e);
    return null;
  }
});

/** Every watched client on the board: one read of the records, one account read per such client. */
export async function onboardingFormsFor(ctxs: Ctx[]): Promise<Record<string, OnboardingFormState>> {
  if (!configured()) return {};
  const out: Record<string, OnboardingFormState> = {};
  try {
    const bySlug = new Map((await listClientRecords()).map((r) => [r.slug, r]));
    const accounts = new Map<string, Awaited<ReturnType<typeof getAccount>>>();
    for (const ctx of ctxs) {
      if (ctx.externalManaged) continue;
      const record = bySlug.get(ctx.slug);
      if (!ctx.promotedFromMockup && !record?.leadId) continue;
      let account = null;
      if (record?.email) {
        if (!accounts.has(record.email)) accounts.set(record.email, await getAccount(record.email).catch(() => null));
        account = accounts.get(record.email) ?? null;
      }
      const state = onboardingFormState({ slugs: slugsOf(ctx), promoted: Boolean(ctx.promotedFromMockup), leadId: record?.leadId, account });
      if (state) out[ctx.slug] = state;
    }
  } catch (e) {
    console.error('[onboardingForm] could not read the board', e);
  }
  return out;
}
