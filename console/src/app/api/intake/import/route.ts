import { NextResponse } from 'next/server';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { getIntake, markIntakeImported } from '@/lib/intakeQueue';
import { clientRecordsConfigured, markSlugOnboarded } from '@/lib/clientRecord';
import { resolveRepoRoot, isValidSlug, writeClientIntake, type IntakeEnvelope } from '@/lib/export';
import { loadIntake } from '@/lib/intake';
import { mergeIntakeOverLead } from '@/lib/leadCarryover';

// Claim a queued intake: write clients/<slug>/site.ts (the INTAKE envelope onboard.js reads)
// and mark the queue item imported so it drops out of the Step 1 grid.
//
// Over an existing file it no longer replaces wholesale (sales tool, 2026-11-14): whatever the
// lead carried over (`_meta.lead_facts`, lib/leadCarryover.ts) is kept wherever the onboarding
// answers give no value of their own. The answers win everywhere they do. A file with no lead data
// is replaced exactly as before.
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { id?: unknown; slug?: unknown; overwrite?: unknown };
    const id = typeof body.id === 'string' ? body.id : '';
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const overwrite = body.overwrite === true;

    if (!id) return NextResponse.json({ error: 'Missing intake id.' }, { status: 400 });
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'Invalid slug (use letters, numbers, - or _).' }, { status: 400 });
    }

    const item = await getIntake(id);
    if (!item) return NextResponse.json({ error: 'Intake not found or expired.' }, { status: 404 });

    const repoRoot = resolveRepoRoot();
    const siteTsPath = resolve(repoRoot, 'clients', slug, 'site.ts');
    if (existsSync(siteTsPath) && !overwrite) {
      return NextResponse.json(
        { error: `clients/${slug}/site.ts already exists.`, needsOverwrite: true },
        { status: 409 },
      );
    }

    const existing = existsSync(siteTsPath) ? await loadIntake(siteTsPath) : null;
    writeClientIntake(repoRoot, slug, mergeIntakeOverLead(existing, item.intake as IntakeEnvelope));
    await markIntakeImported(id);
    // An intake in the queue is a submitted wizard, which is exactly what the Build/Onboard
    // gate waits for. This also unlocks a converted-lead shell that gets its real data by
    // being imported over (overwrite). Best-effort: the import has already succeeded.
    if (clientRecordsConfigured()) await markSlugOnboarded(slug).catch(() => {});
    return NextResponse.json({ ok: true, slug, plan: item.plan });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to import intake.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
