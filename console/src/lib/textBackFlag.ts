/**
 * When a client's lead form may show the "Text me back" tab, and what the A2P chain writes when
 * that changes (Xander, 2026-12-03).
 *
 * The tab is drawn from `NEXT_PUBLIC_LEAD_TEXTBACK=on` in the site's `.env.local` (inlined into
 * the form at build). It is turned on here, and only here, when ALL of these hold:
 *  - the plan calls leads back (Growth, Enterprise), the same list as `LEAD_CALLBACK`;
 *  - the chain's derived status is `verified`: the campaign is VERIFIED and every number is in the
 *    client's own service (`portalStatusFor` in lib/a2p-register.js);
 *  - the registration names the client's own Messaging Service, which is not JDD's master one.
 *
 * In the same step the portal record gets `messagingServiceSid`, which the agency's `messaging`
 * gate and text-back read. Nothing wrote that field before. Any other status takes the flag off.
 *
 * The flag only draws the tab. The agency checks the plan, the campaign, the sender and the
 * consent again at send time, so a stale flag can never send a text.
 *
 * Pure, so the rule is tested exactly as the server runs it.
 */

export const TEXT_BACK_FLAG = 'NEXT_PUBLIC_LEAD_TEXTBACK';
const SERVICE_SID = /^MG[0-9a-fA-F]{32}$/;

export interface TextBackDecision {
  /** Write `NEXT_PUBLIC_LEAD_TEXTBACK=on` (and the client's service) to each site's .env.local. */
  on: boolean;
  /** The client's own service, for the portal record and `CLIENT_MESSAGING_SERVICE_SID`. */
  messagingServiceSid: string | null;
  /** Why it is off, for the operator. */
  reason: string | null;
}

export function textBackDecision(input: {
  status: string;
  plan: string;
  registration: { messagingServiceSid?: unknown } | null;
  masterServiceSid: string | null | undefined;
}): TextBackDecision {
  const off = (reason: string): TextBackDecision => ({ on: false, messagingServiceSid: null, reason });
  if (input.plan !== 'growth' && input.plan !== 'enterprise') return off('the plan has no Text tab');
  if (input.status !== 'verified') return off('the campaign is not verified');
  const sid = typeof input.registration?.messagingServiceSid === 'string' ? input.registration.messagingServiceSid.trim() : '';
  if (!SERVICE_SID.test(sid)) return off('no Messaging Service is recorded for this client');
  if (input.masterServiceSid && sid === input.masterServiceSid.trim()) {
    return off("the recorded Messaging Service is JDD's own, not the client's");
  }
  return { on: true, messagingServiceSid: sid, reason: null };
}
