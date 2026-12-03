/**
 * The close wizard's Order step: what each field starts as, and what Save sends. One place for
 * both, so every field the step saves is also a field it reads back (Xander, 2026-11-16: resume
 * "did not save the business address or the site ID. or the business name DBA").
 *
 * `order` is the saved order, or a cancelled one when the close is starting over: what was typed
 * then is what the form starts from now. With neither, the fields start from the lead.
 *
 * CLIENT-SAFE.
 */
import type { OperatorOrder } from '@jdd/schema';
import { slugify } from './slugify';

export type OrderPlan = 'website' | 'starter' | 'growth';
/** `declined` is only ever read, from an order saved before the website plan existed. */
export type OrderMode = 'forwarded' | 'published' | 'declined';

export interface OrderFormLead {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email: string;
  planInterest: 'website' | 'starter' | 'growth' | 'enterprise' | null;
  trade: string | null;
  /** A site build's address (the trade mockup's site), to start the Order step from. */
  address?: string;
}

export interface OrderFormValues {
  plan: OrderPlan;
  legalName: string;
  dba: string;
  entityType: string;
  address: string;
  vertical: string;
  contactName: string;
  contactTitle: string;
  email: string;
  phone: string;
  siteSlug: string;
  mode: OrderMode;
  forwardingNumber: string;
  /**
   * The 14-day free trial (Xander, 2026-12-03): card saved at close, nothing charged, both fees
   * charged fourteen days after the onboarding form. Chosen here because the terms read or sent
   * next say whether anything is charged today. Every plan this form offers can have it.
   */
  trial: boolean;
}

export function orderFormValues(
  lead: OrderFormLead,
  order: OperatorOrder | null,
  verticals: { id: string; label: string }[],
): OrderFormValues {
  const c = order?.client;
  return {
    plan: planOfOrder(order) ?? planOfInterest(lead.planInterest),
    legalName: c?.legalName ?? lead.businessName,
    // A saved order with no DBA was saved with the field empty: keep it empty.
    dba: c ? (c.dba ?? '') : lead.businessName,
    entityType: c?.entityType ?? 'LLC',
    address: c?.address ?? lead.address ?? '',
    vertical:
      order?.vertical ??
      verticals.find((v) => v.id === lead.trade || v.label.toLowerCase() === (lead.trade ?? '').toLowerCase())?.id ??
      verticals[0]?.id ??
      '',
    contactName: c?.contactName ?? lead.name,
    contactTitle: c?.contactTitle ?? 'Owner',
    email: c?.email ?? lead.email,
    phone: c?.phone ?? lead.phone,
    siteSlug: order?.siteSlug ?? slugify(lead.businessName),
    // A legacy `declined` is the website plan now (D14), so it never reaches the form as a mode.
    mode: order?.receptionistMode && order.receptionistMode !== 'declined' ? order.receptionistMode : 'forwarded',
    forwardingNumber: order?.forwardingNumber ?? '',
    trial: order?.pricing.kind === 'trial',
  };
}

/**
 * The plan a saved order is for. An order from before the website plan existed (Starter +
 * `declined`) reads as `website` (D14): it was always the site alone, and a new save writes it so.
 * Orders for plans the form cannot pick (Enterprise) read as null and fall back to the lead.
 */
export function planOfOrder(order: OperatorOrder | null): OrderPlan | null {
  if (!order) return null;
  if (order.plan === 'starter' && order.receptionistMode === 'declined') return 'website';
  return order.plan === 'website' || order.plan === 'starter' || order.plan === 'growth' ? order.plan : null;
}

/** The plan a lead's interest starts the form on. */
export function planOfInterest(interest: OrderFormLead['planInterest']): OrderPlan {
  return interest === 'website' || interest === 'starter' ? interest : 'growth';
}

/** The body the Order step POSTs to `/api/sales/orders`. */
export function orderSaveBody(leadId: string, v: OrderFormValues) {
  return {
    leadId,
    siteSlug: v.siteSlug,
    plan: v.plan,
    vertical: v.vertical,
    // A website order carries no receptionistMode and no forwarding number: the plan decides.
    ...(v.plan === 'website' ? {} : { receptionistMode: v.mode, forwardingNumber: v.forwardingNumber }),
    // Only `true` turns the trial on at the agency; a standard order sends nothing.
    ...(v.trial ? { trial: true as const } : {}),
    client: {
      legalName: v.legalName,
      dba: v.dba,
      entityType: v.entityType,
      address: v.address,
      contactName: v.contactName,
      contactTitle: v.contactTitle,
      email: v.email,
      phone: v.phone,
    },
  };
}

export type OrderSaveBody = ReturnType<typeof orderSaveBody>;

/** Which save of which order a form was loaded from. */
export function orderVersion(order: Pick<OperatorOrder, 'id' | 'updatedAt'> | null): string | null {
  return order ? `${order.id}:${order.updatedAt}` : null;
}

/** The fields a save checks, by the label the Order step shows for each. */
export const ORDER_FIELD_LABELS = {
  legalName: 'Legal business name',
  dba: 'Business name (DBA)',
  entityType: 'Entity type',
  address: 'Business address',
  vertical: 'Trade',
  siteSlug: 'Site ID',
  contactName: 'Contact name',
  contactTitle: 'Title',
  email: 'Email (portal login)',
  phone: 'Contact mobile',
  forwardingNumber: 'Your current business number',
} as const;
export type OrderField = keyof typeof ORDER_FIELD_LABELS;

/**
 * `sample`: the field still holds the sample business of the trade mockup holding the lead
 * (lib/mockupSamples.ts), which is no value at all as far as the order is concerned.
 */
export type SaveRefusal = { kind: 'stale' } | { kind: 'blank'; field: OrderField } | { kind: 'sample'; field: OrderField };

/**
 * Whether saving `body` over the lead's `stored` order would lose what is stored (orchestrator,
 * 2026-11-16: "Load first, and refuse to save blanks over existing values").
 *
 * - **Load first:** a form must have been loaded from the stored draft as it is now (`basedOn`,
 *   from `orderVersion`). A form built before the save, or from an older save, is refused rather
 *   than saved over it. That is the stale Resume screen, whose defaults would have replaced the
 *   Site ID and the DBA.
 * - **No blanks:** a value the draft holds is never replaced by an empty one. The agency requires
 *   most fields but not the DBA, so a blank DBA used to be dropped from the order. The forwarding
 *   number may go only with the forwarding.
 *
 * Only a live draft is protected: past the draft the agency refuses any change, and after a cancel
 * a save makes a new order.
 */
export function saveRefusal(stored: OperatorOrder | null, body: OrderSaveBody, basedOn: string | null): SaveRefusal | null {
  if (!stored || stored.status !== 'draft') return null;
  if (basedOn !== orderVersion(stored)) return { kind: 'stale' };
  const blank = (s: unknown) => typeof s !== 'string' || s.trim() === '';
  const had = (s: unknown) => !blank(s);
  const c = stored.client;
  const pairs: [OrderField, unknown, unknown][] = [
    ['legalName', c.legalName, body.client.legalName],
    ['dba', c.dba, body.client.dba],
    ['entityType', c.entityType, body.client.entityType],
    ['address', c.address, body.client.address],
    ['vertical', stored.vertical, body.vertical],
    ['siteSlug', stored.siteSlug, body.siteSlug],
    ['contactName', c.contactName, body.client.contactName],
    ['contactTitle', c.contactTitle, body.client.contactTitle],
    ['email', c.email, body.client.email],
    ['phone', c.phone, body.client.phone],
  ];
  if (body.receptionistMode === 'forwarded') pairs.push(['forwardingNumber', stored.forwardingNumber, body.forwardingNumber]);
  for (const [field, was, now] of pairs) if (had(was) && blank(now)) return { kind: 'blank', field };
  return null;
}

/**
 * What a refusal says. PENDING APPROVAL (sent to the orchestrator 2026-11-16, not yet approved):
 * the blank one follows the agency's own "{label} is required." Neutral labels, as the client
 * watches the wizard.
 */
export function saveRefusalText(r: SaveRefusal): string {
  // A sample value is refused in the blank's words: the field is as good as empty.
  return r.kind === 'stale' ? 'Saved order loaded.' : `${ORDER_FIELD_LABELS[r.field]} is required.`;
}
