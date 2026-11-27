import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextResponse, type NextRequest } from 'next/server';
import { clientDir } from '@/lib/paths';
import { readDraft, writeDraft } from '@/lib/draft';
import { guardOnboarded } from '@/lib/onboardingGate';
import { loadIntake } from '@/lib/intake';
import { isMockupSlug, sessionMismatch } from '@/lib/mockups';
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

  // A trade mockup: only the build it holds now may save (lib/mockups.ts sessionMismatch). A tab
  // left open on an earlier lead would otherwise write that lead's work into the next lead's build,
  // and right after a reset there is no draft on disk for staleDraftSave to compare against.
  if (isMockupSlug(slug)) {
    const intake = await loadIntake(resolve(clientDir(slug), 'site.ts'));
    if (sessionMismatch(intake?.sites?.[0] ?? null, (bundle as { previewSession?: unknown }).previewSession)) {
      return NextResponse.json({ error: DRAFT_CONFLICT_TEXT.message, conflict: true }, { status: 409 });
    }
  }

  writeDraft(slug, bundle);
  return NextResponse.json({ ok: true });
}
