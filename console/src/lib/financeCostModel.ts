/**
 * What one client can cost to serve, per plan, at most. Pure: no I/O.
 *
 * This is an ESTIMATE for the Clients and Cost model tabs: the margin a plan leaves in its worst
 * month. It never enters the Overview's money or the tax figures, which use only Stripe and the
 * expense ledger (see financeDerive.ts). Real Retell and Twilio bills are logged as expenses.
 *
 * ── Worst case, and why that is the right ceiling ───────────────────────────────────────────
 *
 * A client's voice cost is capped by its plan's included minutes: past the allowance each minute
 * is billed at $0.20 (schedules.ts OVERAGE_PER_MINUTE) against about $0.10 of cost, so overage
 * adds margin. The maximum therefore spends every included minute at the dearer per-minute rate
 * (the callback leg on plans that place callbacks), and adds the heavy case for what the
 * allowance does not cap: forwarding calls the owner answers, and texts.
 *
 * ── Rates ───────────────────────────────────────────────────────────────────────────────────
 *
 * Every default is a vendor list price read from the cited page on `checkedAt`. A rate that
 * could not be read is `null`: shown as open, counted as nothing, never filled with a guess.
 * The owner can correct any rate from the Cost model tab (stored in KV, financeCostModelStore.ts).
 */

import type { Cents } from './financeTypes';

export type PlanId = 'website' | 'starter' | 'growth' | 'enterprise';
export const PLAN_ORDER: PlanId[] = ['website', 'starter', 'growth', 'enterprise'];

/**
 * Schedule A facts per plan: juneau-digital-designs/app/lib/legal/schedules.ts. The prices are
 * pinned equal to sales-tool.ts TIERS by test/finance-cost-model.test.mjs, so a reprice that
 * reaches one and not the other fails the suite. Enterprise is costed at its maximum of 3 sites.
 */
// Repriced 2026-12-03: starter (Pro) 29_700 -> 19_700, growth 49_700 -> 29_700,
// enterprise 109_700 -> 89_700. Onboarding (setupCents) and website are unchanged.
export const PLAN_FACTS: Record<PlanId, { monthlyCents: Cents; setupCents: Cents; minutes: number; sites: number }> = {
  website: { monthlyCents: 9_700, setupCents: 29_700, minutes: 0, sites: 1 },
  starter: { monthlyCents: 19_700, setupCents: 29_700, minutes: 100, sites: 1 },
  growth: { monthlyCents: 29_700, setupCents: 29_700, minutes: 350, sites: 1 },
  enterprise: { monthlyCents: 89_700, setupCents: 69_700, minutes: 1_050, sites: 3 },
};

/** Overage billed per minute past the allowance, schedules.ts OVERAGE_PER_MINUTE. */
export const OVERAGE_PER_MINUTE = 0.2;

export const RATES_CHECKED_AT = '2026-11-27';

export interface CostRate {
  id: RateId;
  vendor: string;
  item: string;
  /** Shown after the number. */
  unit: string;
  /** Dollars (or percent for stripePct). Null when the price could not be verified. */
  value: number | null;
  source: string;
  note?: string;
}

export type RateId =
  | 'retellInfra'
  | 'retellVoice'
  | 'retellLlm'
  | 'twNumber'
  | 'twInbound'
  | 'twOutbound'
  | 'twSip'
  | 'callbackLeg'
  | 'smsSegment'
  | 'carrierFee'
  | 'campaignMonthly'
  | 'kvShare'
  | 'domain'
  | 'stripePct'
  | 'stripeFixed';

const RETELL = 'https://www.retellai.com/pricing';
const TW_VOICE = 'https://www.twilio.com/en-us/voice/pricing/us';
const TW_SMS = 'https://www.twilio.com/en-us/sms/pricing/us';

export const COST_RATES: CostRate[] = [
  { id: 'retellInfra', vendor: 'Retell', item: 'Voice infrastructure', unit: 'a minute', value: 0.055, source: RETELL },
  { id: 'retellVoice', vendor: 'Retell', item: 'Platform voice (not ElevenLabs)', unit: 'a minute', value: 0.015, source: RETELL },
  { id: 'retellLlm', vendor: 'Retell', item: 'LLM, GPT 4.1 mini, standard tier', unit: 'a minute', value: 0.0128, source: RETELL, note: 'Calls over own SIP telephony carry no Retell telephony charge.' },
  { id: 'twNumber', vendor: 'Twilio', item: 'Local number', unit: 'a month', value: 1.15, source: TW_VOICE },
  { id: 'twInbound', vendor: 'Twilio', item: 'Inbound call to a local number', unit: 'a minute', value: 0.0085, source: TW_VOICE },
  { id: 'twOutbound', vendor: 'Twilio', item: 'Outbound call (the forward to the owner)', unit: 'a minute', value: 0.014, source: TW_VOICE },
  { id: 'twSip', vendor: 'Twilio', item: 'SIP interface, each way', unit: 'a minute', value: 0.004, source: TW_VOICE },
  {
    id: 'callbackLeg',
    vendor: 'Twilio or Retell',
    item: 'Callback leg to the phone network',
    unit: 'a minute',
    value: 0.018,
    source: TW_VOICE,
    note: 'How callbacks reach the network is not confirmed. Upper bound used: SIP $0.004 plus outbound $0.014. Retell telephony would be $0.015.',
  },
  { id: 'smsSegment', vendor: 'Twilio', item: 'SMS segment, long code', unit: 'a segment', value: 0.0083, source: TW_SMS },
  { id: 'carrierFee', vendor: 'Twilio', item: 'Carrier fee, highest (Verizon)', unit: 'a segment', value: 0.005, source: TW_SMS, note: 'AT&T $0.0035, T-Mobile $0.0045, Verizon $0.005.' },
  {
    id: 'campaignMonthly',
    vendor: 'Twilio',
    item: 'Client texting campaign, CUSTOMER_CARE',
    unit: 'a month',
    value: 10,
    source: 'https://support.twilio.com/hc/en-us/articles/1260803965530',
    note: '$1.50 to $10 by use case. Read from Twilio support through a search result; the article did not load directly.',
  },
  {
    id: 'kvShare',
    vendor: 'Upstash',
    item: 'Redis share for one site, if past the free tier',
    unit: 'a month',
    value: 0.06,
    source: 'https://upstash.com/pricing/redis',
    note: 'Free to 500K commands a month, then $0.20 per 100K. 30K commands a site is an estimate.',
  },
  {
    id: 'domain',
    vendor: 'Cloudflare',
    item: '.com registration at cost',
    unit: 'a month',
    value: null,
    source: 'https://www.cloudflare.com/products/registrar/',
    note: 'Open: the price page did not load, and whether JDD or the client pays is not settled.',
  },
  { id: 'stripePct', vendor: 'Stripe', item: 'Card 2.9% plus Billing 0.7%', unit: '%', value: 3.6, source: 'https://stripe.com/billing/pricing' },
  { id: 'stripeFixed', vendor: 'Stripe', item: 'Per card payment', unit: 'a payment', value: 0.3, source: 'https://stripe.com/pricing' },
];

export type HeavyId = 'callsPerSite' | 'ownerAnswersPct' | 'ownerCallMinutes' | 'leadsPerSite' | 'customerSegmentsPerSite';

export interface HeavyAssumption {
  id: HeavyId;
  label: string;
  value: number;
  basis: string;
}

export const HEAVY_ASSUMPTIONS: HeavyAssumption[] = [
  { id: 'callsPerSite', label: 'Calls to the business number a month, per site', value: 250, basis: 'Estimate, top of the October research range' },
  { id: 'ownerAnswersPct', label: 'Share the owner answers, %', value: 73, basis: 'Estimate, from a 27% home-services miss rate' },
  { id: 'ownerCallMinutes', label: 'Minutes per call the owner answers', value: 3, basis: 'Estimate, no data yet' },
  { id: 'leadsPerSite', label: 'Web-form leads a month, per site', value: 40, basis: 'Estimate, heavy case' },
  { id: 'customerSegmentsPerSite', label: 'Customer text segments a month, per site', value: 300, basis: 'Estimate, no Growth client texting yet' },
];

/** Measured on real calls (plan-consolidation report, 2026-11-17). Not editable. */
export const MEASURED = {
  minutesPerAiCall: 1.52,
  segmentsPerOwnerText: 2.625,
  /** 15 seconds of forward ring before the agent picks up. */
  ringMinutes: 0.25,
};

export interface CostModel {
  rates: Record<RateId, number | null>;
  heavy: Record<HeavyId, number>;
}

export function defaultCostModel(): CostModel {
  return {
    rates: Object.fromEntries(COST_RATES.map((r) => [r.id, r.value])) as Record<RateId, number | null>,
    heavy: Object.fromEntries(HEAVY_ASSUMPTIONS.map((h) => [h.id, h.value])) as Record<HeavyId, number>,
  };
}

/** Stored overrides merged over the defaults. An unknown or non-numeric stored value is ignored. */
export function mergeCostModel(stored: Partial<{ rates: Record<string, unknown>; heavy: Record<string, unknown> }> | null): CostModel {
  const model = defaultCostModel();
  for (const [k, v] of Object.entries(stored?.rates ?? {})) {
    if (k in model.rates && typeof v === 'number' && Number.isFinite(v) && v >= 0) model.rates[k as RateId] = v;
  }
  for (const [k, v] of Object.entries(stored?.heavy ?? {})) {
    if (k in model.heavy && typeof v === 'number' && Number.isFinite(v) && v >= 0) model.heavy[k as HeavyId] = v;
  }
  return model;
}

/** One month of one client's usage. */
export interface Usage {
  /** What Stripe charged this month, cents. Drives the Stripe line. */
  billedCents: Cents;
  /** AI minutes on inbound calls. */
  inboundMinutes: number;
  /** AI minutes on callbacks the agent placed. */
  callbackMinutes: number;
  /** Minutes the owner answered, forwarded over both Twilio legs. */
  forwardedMinutes: number;
  ownerTexts: number;
  customerSegments: number;
  numbers: number;
  textingCampaign: boolean;
  sites: number;
}

export type CostLineId = 'stripe' | 'voice' | 'forwarding' | 'texts' | 'numbers' | 'campaign' | 'hosting';

export const COST_LINE_LABELS: Record<CostLineId, string> = {
  stripe: 'Stripe fees',
  voice: 'AI voice minutes',
  forwarding: 'Forwarding calls the owner answers',
  texts: 'Texts',
  numbers: 'Phone numbers',
  campaign: 'Client texting campaign',
  hosting: 'Hosting and storage',
};

export type CostLines = Record<CostLineId, Cents> & { total: Cents };

const n = (v: number | null | undefined) => v ?? 0;

export function costLines(u: Usage, model: CostModel): CostLines {
  const r = model.rates;
  const aiMinute = n(r.retellInfra) + n(r.retellVoice) + n(r.retellLlm);
  const inboundLegs = n(r.twInbound) + n(r.twSip);
  const forwardLegs = n(r.twInbound) + n(r.twOutbound);
  const segment = n(r.smsSegment) + n(r.carrierFee);
  const aiCalls = u.inboundMinutes / MEASURED.minutesPerAiCall;

  const dollars = {
    stripe: u.billedCents > 0 ? (u.billedCents / 100) * (n(r.stripePct) / 100) + n(r.stripeFixed) : 0,
    voice:
      u.inboundMinutes * (aiMinute + inboundLegs) +
      aiCalls * MEASURED.ringMinutes * forwardLegs +
      u.callbackMinutes * (aiMinute + n(r.callbackLeg)),
    forwarding: u.forwardedMinutes * forwardLegs,
    texts: (u.ownerTexts * MEASURED.segmentsPerOwnerText + u.customerSegments) * segment,
    numbers: u.numbers * n(r.twNumber),
    campaign: u.textingCampaign ? n(r.campaignMonthly) : 0,
    hosting: u.sites * (n(r.kvShare) + n(r.domain)),
  };
  const cents = Object.fromEntries(
    Object.entries(dollars).map(([k, v]) => [k, Math.round(v * 100)]),
  ) as Record<CostLineId, Cents>;
  return { ...cents, total: Object.values(cents).reduce((a, b) => a + b, 0) };
}

/**
 * The worst month for one client on a plan. `billedCents` defaults to the plan's list price; pass
 * what Stripe actually charges (a grandfathered price, an add-on) to cost the Stripe line on it.
 */
export function planMaxUsage(plan: PlanId, model: CostModel, billedCents?: Cents): Usage {
  const f = PLAN_FACTS[plan];
  const billed = billedCents ?? f.monthlyCents;
  if (plan === 'website') {
    return { billedCents: billed, inboundMinutes: 0, callbackMinutes: 0, forwardedMinutes: 0, ownerTexts: 0, customerSegments: 0, numbers: 0, textingCampaign: false, sites: 1 };
  }
  const h = model.heavy;
  const s = f.sites;
  const calls = s * h.callsPerSite;
  const ownerShare = Math.min(100, h.ownerAnswersPct) / 100;
  const aiCalls = calls * (1 - ownerShare);
  // Pro places no callbacks, so its allowance is spent on inbound calls. The others
  // spend it on callbacks, the dearer minute.
  const callbacks = plan !== 'starter';
  return {
    billedCents: billed,
    inboundMinutes: callbacks ? 0 : f.minutes,
    callbackMinutes: callbacks ? f.minutes : 0,
    forwardedMinutes: calls * ownerShare * h.ownerCallMinutes,
    ownerTexts: (callbacks ? aiCalls : Math.min(aiCalls, f.minutes / MEASURED.minutesPerAiCall)) + s * h.leadsPerSite,
    customerSegments: callbacks ? s * h.customerSegmentsPerSite : 0,
    numbers: s,
    textingCampaign: callbacks,
    sites: s,
  };
}

export function planMaxCost(plan: PlanId, model: CostModel, billedCents?: Cents): CostLines {
  return costLines(planMaxUsage(plan, model, billedCents), model);
}

/** The rates the model could not verify. Shown as open; they add nothing to any total. */
export function openRates(model: CostModel): CostRate[] {
  return COST_RATES.filter((r) => model.rates[r.id] === null);
}
