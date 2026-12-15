import { existsSync } from 'node:fs';
import { NextResponse } from 'next/server';
import { clientDir } from '@/lib/paths';
import { isValidSlug } from '@/lib/clientSlug';
import {
  readStore, readLogo, saveInputs, savePick, cleanPick, cleanSession, LOGO_MAX_BYTES,
} from '@/lib/palette-gen/store';

export const runtime = 'nodejs';

/**
 * The Colors drawer's saved palette history for one client (lib/palette-gen/store.ts).
 *
 * GET  ?slug=&session=  → { store, logo } (logo a PNG data URL, or null)
 * POST { slug, session, colors?, note?, logo?, pick? }: logo is the PNG's base64 (null takes it
 *      away); pick is { name, source, templateId } (null forgets it). Batches are not written here:
 *      only the generate route appends them, from answers it checked.
 *
 * Local console only. Writes nothing outside clients/{slug}/, and never makes that folder.
 */

function dirFor(slug: unknown): string | null {
  if (typeof slug !== 'string' || !isValidSlug(slug)) return null;
  const dir = clientDir(slug);
  return existsSync(dir) ? dir : null;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const dir = dirFor(url.searchParams.get('slug'));
  if (!dir) return NextResponse.json({ error: 'Unknown client.' }, { status: 404 });
  const store = readStore(dir, cleanSession(url.searchParams.get('session')));
  const logo = readLogo(dir, store);
  return NextResponse.json({ store, logo: logo ? `data:image/png;base64,${logo.toString('base64')}` : null });
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const dir = dirFor(body?.slug);
  if (!body || !dir) return NextResponse.json({ error: 'Unknown client.' }, { status: 404 });
  const session = cleanSession(body.session);

  let logo: Buffer | null | undefined;
  if (body.logo === null) logo = null;
  else if (typeof body.logo === 'string') {
    const bytes = Buffer.from(body.logo, 'base64');
    if (bytes.length > LOGO_MAX_BYTES || !bytes.subarray(0, 8).equals(PNG)) {
      return NextResponse.json({ error: 'The logo must be a PNG under 5 MB.' }, { status: 400 });
    }
    logo = bytes;
  }

  let store = saveInputs(dir, session, {
    ...(body.colors !== undefined ? { colors: body.colors } : {}),
    ...(body.note !== undefined ? { note: body.note } : {}),
    ...(logo !== undefined ? { logo } : {}),
  });

  if (body.pick !== undefined) {
    const pick = body.pick === null ? null : cleanPick(body.pick);
    if (body.pick !== null && !pick) return NextResponse.json({ error: 'That palette could not be saved.' }, { status: 400 });
    store = savePick(dir, session, pick);
  }
  return NextResponse.json({ ok: true, logoId: store.logoId, pick: store.pick });
}
