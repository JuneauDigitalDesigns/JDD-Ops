import { NextResponse } from 'next/server';
import { resolve } from 'node:path';
import { isValidSlug } from '@/lib/export';
import { clientDir } from '@/lib/paths';
import { parseIntakeSource } from '@/lib/intake';
import { parseExportedPage } from '@/lib/studio-readback';
import {
  resolveDeployTarget,
  readSyncState,
  showAtRef,
  type RepoSyncState,
  type DeployResolution,
} from '@/lib/git-state';
import { diffComposition, diffContent, type DeployDiff } from '@/lib/deploy-diff';
import { readRepoSiteContent, resolveRepoRoot } from '@/lib/export';
import { loadIntake, readEnvLocal } from '@/lib/intake';
import { loadProvisionedFields } from '@/lib/provisionedFields';
import { getPath } from '@/lib/merge';
import { shipsAs, type ShipsAsInputs } from '@/lib/shipsAs';
import { isE2eTestClient } from '@/lib/sampleShowcase';
import { isMockupSlug, mockupOf } from '@/lib/mockups';
import { decideShippedNumber, sourceOrder } from '@/lib/shippedNumber';
import { privacyFlagsForExport } from '@/lib/privacyPlanFlags';
import { loadSitePrivacy } from '@/lib/sitePrivacy';

/**
 * What would change on the LIVE site if this studio state were deployed.
 *
 * The baseline is what's committed at the remote ref — read with `git show`, not off disk.
 * That distinction is the entire fix: this route used to read the repo's working tree, which
 * a previous export had already overwritten, so it compared the studio against the studio's
 * own unshipped output and concluded everything matched while Vercel served a three-week-old
 * build. The working tree is where unshipped work LIVES; it can never be the baseline for
 * "what's different from live".
 *
 * Read-only — nothing here writes, stashes or checks out, so the operator's uncommitted work
 * is untouched and the dialog is safe to open on every keystroke of a rebuild.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export interface DiffResponse {
  /** Nothing has ever been pushed — the whole site is new. */
  firstDeploy: boolean;
  /** Set when the repo must not be deployed from; the dialog explains and disables Deploy. */
  blocker: string | null;
  blockerDetail: string | null;
  diff: DeployDiff;
  sync: RepoSyncState | null;
  /** The ref the diff is measured against, e.g. `origin/master`. */
  baselineRef: string | null;
  /** False when the shipped site.ts couldn't be read/parsed — say so, don't imply clean. */
  contentComparable: boolean;
  compositionComparable: boolean;
  /** The branch a deploy would push to. */
  remoteBranch: string | null;
  /** Which rule chose it, so the dialog can flag a guess rather than assert it. */
  resolvedBy: DeployResolution;
  /** The remote's default branch — what Vercel builds as production. */
  defaultBranch: string | null;
  /**
   * The parsed site.ts committed at baselineRef: the RAW shipped values.
   *
   * Shipped so the dialog can offer a per-row "revert". ContentChange.before is a DISPLAY
   * string from show() — an array collapses to "3 items", an object to "{…}" — so a change row
   * on its own can never be turned back into the value it replaced. Null when unparseable.
   */
  baselineContent: unknown | null;
  /** The composition parsed out of the committed page.tsx, for the same reason. */
  baselineComposition: {
    selections: Record<string, string>;
    skins: Record<string, string>;
    order: string[];
  } | null;
  /**
   * What the export decides for itself, so the dialog diffs what will ship rather than the
   * Studio's content (lib/shipsAs.ts): the repo's provisioned fields, which the export keeps over
   * the Studio's, and the client's old numbers, which it rewrites in copy to the shipped one.
   */
  shipsAs: ShipsAsInputs;
}

/**
 * The export's own inputs to its provisioned overlay and copy phone rewrite, read the same way:
 * the repo's working-tree site.ts (the export snapshots it before writing), the single-site
 * intake's phone, and CLIENT_FORWARD_PHONE. Best-effort: anything unreadable is left out, which
 * only means the dialog shows the Studio's value, as it did before.
 */
async function readShipsAsInputs(slug: string): Promise<ShipsAsInputs> {
  const repoRoot = resolveRepoRoot();
  const provisioned: { path: string; value: unknown }[] = [];
  try {
    const pf = await loadProvisionedFields();
    const repo = readRepoSiteContent(repoRoot, slug, pf.extractContentObject);
    if (repo) for (const path of pf.PROVISIONED_FIELDS) provisioned.push({ path, value: getPath(repo, path) });
  } catch {
    // No provisioned values known: the Studio's stand.
  }
  const intake = await loadIntake(resolve(repoRoot, 'clients', slug, 'site.ts')).catch(() => null);
  const intakePhone = intake?.sites?.length === 1 ? intake.sites[0]?.brand?.phone ?? null : null;
  let forwardPhone = '';
  try {
    forwardPhone = readEnvLocal(resolve(repoRoot, 'clients', slug)).CLIENT_FORWARD_PHONE ?? '';
  } catch {
    // No .env.local: nothing to add.
  }
  // A real client ships the number from its source of truth (lib/shippedNumber.ts), the same
  // decision the export makes. The Studio's own number is only asked when nothing before it is
  // real, and the dialog applies that part itself, so it is left out here.
  const mockup = isMockupSlug(slug) && mockupOf(intake?.sites?.[0]);
  if (!mockup && !isE2eTestClient(slug)) {
    try {
      const dir = resolve(repoRoot, 'clients', slug);
      const receptionist = privacyFlagsForExport(
        (await loadSitePrivacy()).privacyFlagsFromEnvFile(resolve(dir, '.env.local')),
        intake?.sites?.[0]?._meta?.selectedPlan,
      ).receptionist;
      const repoPhone = provisioned.find((p) => p.path === 'brand.phone')?.value;
      const repoHref = provisioned.find((p) => p.path === 'brand.phoneHref')?.value;
      const d = decideShippedNumber({ receptionist, twilioNumber: readEnvLocal(dir).TWILIO_NUMBER, intakePhone, repoPhone });
      const order = sourceOrder(receptionist);
      if (d.source && order.indexOf(d.source) < order.indexOf('studio')) {
        return {
          provisioned: [{ path: 'brand.phone', value: d.phone }, { path: 'brand.phoneHref', value: d.phoneHref }],
          oldPhones: [intakePhone, forwardPhone, repoPhone, repoHref, ...d.placeholders],
        };
      }
    } catch {
      // Fall through to the repo's values, as before.
    }
  }
  return { provisioned, oldPhones: [intakePhone, forwardPhone] };
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const slug = String(body.slug ?? '').trim();
    if (!isValidSlug(slug)) {
      return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
    }

    const repoDir = resolve(clientDir(slug), 'repo');
    const target = await resolveDeployTarget(repoDir);

    const empty: DeployDiff = { composition: [], content: [], clean: false };
    /** Fields that are only knowable once a deploy target resolved. */
    const noTarget = {
      remoteBranch: null,
      resolvedBy: 'none' as DeployResolution,
      defaultBranch: null,
      baselineContent: null,
      baselineComposition: null,
      shipsAs: { provisioned: [], oldPhones: [] } as ShipsAsInputs,
    };

    if (!target) {
      return NextResponse.json({
        firstDeploy: true,
        blocker: 'no-repo',
        blockerDetail: `No git repository at clients/${slug}/repo — export the site first.`,
        diff: empty,
        sync: null,
        baselineRef: null,
        contentComparable: false,
        compositionComparable: false,
        ...noTarget,
      } satisfies DiffResponse);
    }

    if (target.blocker) {
      // Refuse loudly. 'not-own-repo' in particular means git would operate on an ancestor
      // repo (for a client folder, that's the ops repo) — never let a deploy near that.
      const detail =
        target.blocker === 'not-own-repo'
          ? `clients/${slug}/repo is not its own git repository — git resolves it to ${target.toplevel}. Deploying would commit and push THAT repo. Run \`git init\` in the client repo and set its origin (onboard.js normally does this).`
          : `clients/${slug}/repo has no \`origin\` remote, so there is nowhere to deploy to.`;
      return NextResponse.json({
        firstDeploy: false,
        blocker: target.blocker,
        blockerDetail: detail,
        diff: empty,
        sync: null,
        baselineRef: null,
        contentComparable: false,
        compositionComparable: false,
        ...noTarget,
      } satisfies DiffResponse);
    }

    const sync = await readSyncState(repoDir, target);

    // Never pushed: there is no baseline to diff against, and everything is unshipped.
    if (!target.remoteRef || !sync.remoteSha) {
      return NextResponse.json({
        firstDeploy: true,
        blocker: null,
        blockerDetail: null,
        diff: { composition: [], content: [], clean: false },
        sync,
        baselineRef: null,
        contentComparable: false,
        compositionComparable: false,
        ...noTarget,
        remoteBranch: target.remoteBranch,
        resolvedBy: target.resolvedBy,
        defaultBranch: target.defaultBranch,
      } satisfies DiffResponse);
    }

    // ── Baselines, read out of git rather than off disk ────────────────────────────────
    const shippedContentSrc = await showAtRef(repoDir, target.remoteRef, 'src/data/site.ts');
    const shippedContent = shippedContentSrc ? await parseIntakeSource(shippedContentSrc) : null;
    const shippedSite = shippedContent?.sites?.[0] ?? null;
    const contentComparable = Boolean(shippedSite);

    const shippedPageSrc = await showAtRef(repoDir, target.remoteRef, 'src/app/page.tsx');
    const shippedComposition = shippedPageSrc ? parseExportedPage(shippedPageSrc) : null;
    const compositionComparable = Boolean(shippedComposition);

    const composition = shippedComposition
      ? diffComposition(
          {
            selections: shippedComposition.selections,
            skins: shippedComposition.skins,
            order: shippedComposition.order,
          },
          { selections: body.selections ?? {}, skins: body.skins ?? {}, order: body.order ?? [] },
        )
      : [];
    const shipsAsInputs = await readShipsAsInputs(slug);
    const content = shippedSite ? diffContent(shippedSite, shipsAs(body.content ?? {}, shipsAsInputs)) : [];

    /**
     * `clean` means "pressing Deploy would change nothing on the live site" — which is a
     * stronger claim than "the studio matches the baseline". Uncommitted files and unpushed
     * commits are both unshipped work, and treating them as clean is the exact bug being
     * fixed here. An unreadable baseline is also not clean: we don't know, and guessing
     * "fine" is how this went wrong the first time.
     */
    const clean =
      composition.length === 0 &&
      content.length === 0 &&
      sync.dirtyFiles.length === 0 &&
      sync.ahead === 0 &&
      contentComparable &&
      compositionComparable;

    return NextResponse.json({
      firstDeploy: false,
      blocker: null,
      blockerDetail: null,
      diff: { composition, content, clean },
      sync,
      baselineRef: target.remoteRef,
      contentComparable,
      compositionComparable,
      remoteBranch: target.remoteBranch,
      resolvedBy: target.resolvedBy,
      defaultBranch: target.defaultBranch,
      // The raw shipped state. The dialog recomputes the diff from this locally so a revert is
      // instant and doesn't cost a `git fetch` per click — and so a row can be resolved back to
      // an actual value rather than to the display string in ContentChange.before.
      baselineContent: shippedSite,
      baselineComposition: shippedComposition
        ? {
            selections: shippedComposition.selections,
            skins: shippedComposition.skins,
            order: shippedComposition.order,
          }
        : null,
      shipsAs: shipsAsInputs,
    } satisfies DiffResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not compute the diff.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
