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
