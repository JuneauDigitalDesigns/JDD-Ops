import { intakeOrigin, type IntakeOrigin, type QueuedIntake } from '@jdd/schema';

/**
 * How a signup in the intake queue reached JDD: closed on a sales call, or self-serve on the
 * agency site. The home page's Clients badge counts the self-serve ones (Xander, 2026-11-16).
 *
 * 1. The ids the agency stamps on the queued intake (Xander: "attach the order ID to the signups
 *    when they occur, either self serve or through the sales call wizard"), read by the schema's
 *    `intakeOrigin`: an `orderId` is a call close, a `purchaseId` alone is self-serve.
 * 2. Older intakes carry neither, and `intakeOrigin` says null rather than guess. Then the address
 *    decides: a call close always creates an order, the order claims its site's address
 *    (`jdd:slug-claim:{slug}` holds the order id), and that address is never renamed at
 *    onboarding, so the intake's `slugGuess` is the claimed one. A self-serve site has no order
 *    and nothing claims its address. Claims are released only when an order is cancelled or its
 *    address changes, so a paid close keeps its claim.
 *
 * Pure: the caller does the one read of the claims.
 */
export type SignupOrigin = IntakeOrigin;

/** The ids first; for an older intake, whether an operator order claims its address. */
export function signupOrigin(
  rec: Pick<QueuedIntake, 'orderId' | 'purchaseId'>,
  addressClaimedByOrder: boolean,
): SignupOrigin {
  return intakeOrigin(rec) ?? (addressClaimedByOrder ? 'operator-call' : 'self-serve');
}
