/**
 * How a signup in the intake queue reached JDD: closed on a sales call, or self-serve on the
 * agency site. The home page's Clients badge counts the self-serve ones (Xander, 2026-11-16).
 *
 * 1. The ids the agency stamps on the queued intake (Xander: "attach the order ID to the signups
 *    when they occur, either self serve or through the sales call wizard"): an `orderId` is a
 *    call close, a `purchaseId` alone is self-serve. Same rule as `@jdd/schema` v1.36.0's
 *    `intakeOrigin`; this console pins an older schema, so the two fields are typed here.
 * 2. Older intakes carry neither. Then the address decides: a call close always creates an order,
 *    the order claims its site's address (`jdd:slug-claim:{slug}` holds the order id), and that
 *    address is never renamed at onboarding, so the intake's `slugGuess` is the claimed one. A
 *    self-serve site has no order and nothing claims its address. Claims are released only when
 *    an order is cancelled or its address changes, so a paid close keeps its claim.
 *
 * Pure: the caller does the one read of the claims.
 */
export type SignupOrigin = 'operator-call' | 'self-serve';

/** The two ids the agency stamps on a queued intake from 2026-11-16 on. */
export interface SignupOriginIds {
  orderId?: string | null;
  purchaseId?: string | null;
}

/** From the stamped ids alone; null when neither was stamped (an older intake). */
export function originFromIds(rec: SignupOriginIds): SignupOrigin | null {
  if (rec.orderId) return 'operator-call';
  if (rec.purchaseId) return 'self-serve';
  return null;
}

/** The ids first; for an older intake, whether an operator order claims its address. */
export function signupOrigin(rec: SignupOriginIds, addressClaimedByOrder: boolean): SignupOrigin {
  return originFromIds(rec) ?? (addressClaimedByOrder ? 'operator-call' : 'self-serve');
}
