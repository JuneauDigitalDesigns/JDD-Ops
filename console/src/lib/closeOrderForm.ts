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

export type OrderPlan = 'starter' | 'growth';
export type OrderPeriod = 'monthly' | 'annual';
export type OrderMode = 'forwarded' | 'published' | 'declined';

export interface OrderFormLead {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  email: string;
  planInterest: 'starter' | 'growth' | 'enterprise' | null;
  trade: string | null;
}

export interface OrderFormValues {
  plan: OrderPlan;
  period: OrderPeriod;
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
}

export function orderFormValues(
  lead: OrderFormLead,
  order: OperatorOrder | null,
  verticals: { id: string; label: string }[],
): OrderFormValues {
  const c = order?.client;
  return {
    plan: (order?.plan as OrderPlan | undefined) ?? (lead.planInterest === 'starter' ? 'starter' : 'growth'),
    period: order?.period ?? 'monthly',
    legalName: c?.legalName ?? lead.businessName,
    // A saved order with no DBA was saved with the field empty: keep it empty.
    dba: c ? (c.dba ?? '') : lead.businessName,
    entityType: c?.entityType ?? 'LLC',
    address: c?.address ?? '',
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
    mode: (order?.receptionistMode as OrderMode | undefined) ?? 'forwarded',
    forwardingNumber: order?.forwardingNumber ?? '',
  };
}

/** The body the Order step POSTs to `/api/sales/orders`. */
export function orderSaveBody(leadId: string, v: OrderFormValues) {
  return {
    leadId,
    siteSlug: v.siteSlug,
    plan: v.plan,
    period: v.period,
    vertical: v.vertical,
    receptionistMode: v.mode,
    forwardingNumber: v.forwardingNumber,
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
