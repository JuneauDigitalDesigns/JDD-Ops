import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { readAsset } from '@/lib/coldEmail/assets';
import { parseSettings } from '@/lib/coldEmail/input';
import { smtpReady } from '@/lib/coldEmail/mailer';
import { coldStoreConfigured, getSettings, putSettings, sendStats } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Sender setup.
 *   GET → { settings, flyer, logo, smtpReady, sentToday, lastSentAt }   the asset metas, never their bytes
 *   PUT → { settings }                                                  any subset of the settings
 */
async function view() {
  const stats = await sendStats();
  return {
    settings: await getSettings(),
    flyer: readAsset('flyer')?.meta ?? null,
    logo: readAsset('logo')?.meta ?? null,
    smtpReady: smtpReady(),
    ...stats,
  };
}

export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  return NextResponse.json(await view(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const body = await req.json().catch(() => null);
  const parsed = parseSettings(body, await getSettings());
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  await putSettings(parsed.value);
  appendAudit({
    slug: 'leads', action: 'coldmail.settings', ok: true, summary: 'Cold email sender setup saved',
    // The names of the settings changed, never their words.
    detail: { keys: Object.keys((body ?? {}) as Record<string, unknown>).sort() },
  });
  return NextResponse.json(await view());
}
