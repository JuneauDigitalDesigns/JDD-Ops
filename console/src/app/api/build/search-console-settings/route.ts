import { existsSync } from 'node:fs';
import { NextResponse, type NextRequest } from 'next/server';
import { clientDir } from '@/lib/paths';
import { readGoogleAccount, writeGoogleAccount } from '@/lib/search-console-settings';

/**
 * The client's Google account for Search Console (lib/search-console-settings.ts): read and saved
 * from the intake, kept in clients/<slug>/search-console.json, never in site.ts. Scoped to the
 * Build route's own site, as save-brief is.
 */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug');
  if (!slug || !existsSync(clientDir(slug))) return NextResponse.json({ googleAccount: '' });
  return NextResponse.json({ googleAccount: readGoogleAccount(clientDir(slug)) });
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as { slug?: unknown; googleAccount?: unknown };
  if (typeof b.slug !== 'string' || typeof b.googleAccount !== 'string' || b.googleAccount.length > 320) {
    return NextResponse.json({ error: 'bad request' }, { status: 400 });
  }
  // Only for a client whose folder exists: never create one here.
  if (!existsSync(clientDir(b.slug))) return NextResponse.json({ error: 'client not found' }, { status: 404 });
  writeGoogleAccount(clientDir(b.slug), b.googleAccount);
  return NextResponse.json({ ok: true });
}
