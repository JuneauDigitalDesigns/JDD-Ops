import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { listClientContexts } from '@/lib/clients';
import { onboardingFormsFor } from '@/lib/onboardingForm';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * For the client board: each funnel client's onboarding form, `waiting` or `received`
 * (lib/onboardingFormState.ts). Supplementary, like the unpaid chips and the readiness lights: a
 * failed read leaves the cards without the flag.
 */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  const forms = await onboardingFormsFor(await listClientContexts());
  return NextResponse.json({ forms });
}
