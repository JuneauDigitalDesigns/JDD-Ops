import { existsSync } from 'node:fs';
import { NextResponse, type NextRequest } from 'next/server';
import { clientDir } from '@/lib/paths';
import { readDraft, writeDraft } from '@/lib/draft';
import { guardOnboarded } from '@/lib/onboardingGate';
import { staleDraftSave, DRAFT_CONFLICT_TEXT, type Stamped } from '@/lib/wizardBundle';

export async function POST(req: NextRequest) {
  const body = await req.json() as { slug?: unknown; bundle?: unknown; baseSavedAt?: unknown };
  const { slug, bundle } = body;

  if (!slug || typeof slug !== 'string' || !bundle || typeof bundle !== 'object') {
    return NextResponse.json({ error: 'bad request' }, { status: 400 });
  }
  // Guard: only write for clients whose directory already exists — never create dirs here.
  if (!existsSync(clientDir(slug))) {
    return NextResponse.json({ error: 'client not found' }, { status: 404 });
  }
  const locked = await guardOnboarded(slug);
  if (locked) return locked;

  // Never overwrite a draft that changed after this tab last saw it: a tab left open would save its
  // old state over newer work (lib/wizardBundle.ts staleDraftSave). The tab shows the message and
  // stops saving until it reloads.
  if (staleDraftSave(readDraft(slug) as Stamped | null, body.baseSavedAt)) {
    return NextResponse.json({ error: DRAFT_CONFLICT_TEXT.message, conflict: true }, { status: 409 });
  }

  writeDraft(slug, bundle);
  return NextResponse.json({ ok: true });
}
