/**
 * The close wizard's step names (approved with the wizard, PLAN-sales-call-close.md §9), and the
 * chip a board card shows for a close in progress (board mockup v4, Mockup E: L11, L12).
 *
 * CLIENT-SAFE.
 */
import { resumeStepFor, type CloseStep, type OperatorOrder } from '@jdd/schema';

export const STEP_LABELS: Record<CloseStep, string> = {
  order: 'Order',
  terms: 'Terms',
  payment: 'Payment',
  setup: 'Setup',
  sms: 'SMS registration',
  done: 'Done',
};

export type CloseChip = { kind: 'started'; step: string } | { kind: 'payment' };

/**
 * A saved order not yet sent for payment shows where the close stopped; one sent for payment, or
 * paid and not yet converted, shows Waiting on payment. Cancelled and expired orders show nothing.
 */
export function closeChipFor(order: Pick<OperatorOrder, 'status'> & Partial<OperatorOrder>): CloseChip | null {
  switch (order.status) {
    case 'draft':
    case 'terms-accepted':
      return { kind: 'started', step: STEP_LABELS[resumeStepFor({ order: order as OperatorOrder, a2pStatus: null })] };
    case 'awaiting-payment':
    case 'paid':
    case 'fulfilled':
      return { kind: 'payment' };
    default:
      return null;
  }
}

/**
 * A close under way: the wizard was opened and used (its Order step saved an order at the agency)
 * and it isn't paid yet. The lead card offers "Resume close wizard" for these (Xander, 2026-11-15:
 * "two ways in, one only appears once the wizard has been opened and used"). A paid or fulfilled
 * order is the Leads page's to convert; a cancelled or expired one is over.
 */
export function canResumeClose(order: Pick<OperatorOrder, 'status'>): boolean {
  return order.status === 'draft' || order.status === 'terms-accepted' || order.status === 'awaiting-payment';
}
