// Which saved copy of a client's studio work to open with. No imports: tests load it directly.

/** A wizard bundle carries the time it was saved; bundles saved before this field have none. */
export type Stamped = { savedAt?: number };

/**
 * The newer of this browser's bundle and the server draft.
 *
 * The bundle is saved twice on every change: to this browser's localStorage, and (debounced) to
 * clients/{slug}/.draft.json. Hydration used to prefer localStorage outright, so a browser
 * holding an OLDER copy (another window, another profile, last week's session) opened with its
 * old template and then saved that over the newer server draft. The template picked elsewhere
 * was gone, with nothing on screen to say it had ever existed.
 *
 * Ties and unstamped bundles keep the old preference for this browser's copy.
 */
export function newerBundle<T extends Stamped>(local: T | null | undefined, server: T | null | undefined): T | null {
  if (!local) return server ?? null;
  if (!server) return local;
  return (server.savedAt ?? 0) > (local.savedAt ?? 0) ? server : local;
}

/**
 * Which copy of a client's work opens: a saved draft, the client's repo, or a fresh start.
 *
 * A client with a repo the studio can read back used to open from the repo on every load ("disk
 * wins"), with the edit and generated layers emptied. That was meant for a client exported from
 * the console, so a stale browser copy could never pose as the live site. But onboard.js gives
 * every client a repo whose page.tsx reads back, so the rule fired for clients nobody had exported
 * from the console, and every reload threw away the intake's typed facts (edits) and the copy run
 * (generated), both already saved (Xander, 2026-11-12: "the business facts are not being saved on
 * a reload. And copy generation is also not being saved if you get to the studio step and you
 * haven't exported the project yet").
 *
 * So the repo wins only over work saved BEFORE it was last written (`exportedAt`, the time the
 * console's export or onboard.js last wrote it). A draft saved after that is newer work and opens
 * as saved. An unstamped draft can't show it is newer, and an unknown repo time keeps the repo.
 *
 * One more case wins for the draft (#90): a server draft that EXISTS. A successful export deletes
 * clients/{slug}/.draft.json, so one that exists is work no export has shipped, the only copy of
 * it. That holds even when the repo was written after it: an export writes the composition
 * manifest while wiring the pages (reconcileRoutes), before `npm run build`, so an export that
 * fails at the build moves `exportedAt` past the draft and would otherwise open the half-written
 * repo and drop the draft. (On _e2e_test_growth the 2026-11-11 22:13 export failed earlier, after
 * copying the template, so its photos were saved by the time rule alone; a build failure would not
 * have been.) A copy only in this browser still needs the time rule: it may predate the export.
 */
export function startingBundle<T extends Stamped>(o: {
  saved: T | null | undefined;
  server: T | null | undefined;
  /** The client has a repo the studio reads back (a manifest or a parseable home page). */
  exported: boolean;
  /** Epoch ms the repo was last written, or null when unknown. */
  exportedAt: number | null;
}): { from: 'draft' | 'disk' | 'fresh'; bundle: T | null } {
  const draft = newerBundle(o.saved, o.server);
  if (o.exported) {
    // A server draft survives only an export that did not succeed, or none since: it is unshipped work.
    const unshipped = Boolean(o.server);
    const newer = draft && o.exportedAt !== null && (draft.savedAt ?? 0) > o.exportedAt;
    if (draft && unshipped) return { from: 'draft', bundle: draft };
    return newer ? { from: 'draft', bundle: draft } : { from: 'disk', bundle: null };
  }
  return draft ? { from: 'draft', bundle: draft } : { from: 'fresh', bundle: null };
}

/**
 * Should a save of the server draft be refused, because the draft on disk changed after this tab
 * last saw it? (Xander, 2026-11-18.)
 *
 * On _e2e_test_starter a Build tab left open autosaved its old in-memory bundle over a draft that
 * had been repaired by hand on disk: the stale HVAC copy and a one-item services list came back.
 * Every save now carries `baseSavedAt`, the `savedAt` of the draft this tab last saw (on load, or
 * its own last save), and the server refuses one whose draft on disk is newer.
 *
 * - No draft on disk: nothing to overwrite, so the save goes ahead.
 * - A save with no `baseSavedAt` is a tab that can't say what it saw, which is every tab opened
 *   before this check, the one that did the damage. Refused while a draft exists.
 * - A draft on disk with no `savedAt` (saved before that field) counts as 0, and the wizard sends 0
 *   for one, so it never locks a tab out.
 */
export function staleDraftSave(onDisk: Stamped | null | undefined, baseSavedAt: unknown): boolean {
  if (!onDisk) return false;
  if (typeof baseSavedAt !== 'number') return true;
  return (typeof onDisk.savedAt === 'number' ? onDisk.savedAt : 0) > baseSavedAt;
}

/** What a tab may send as its base: the loaded draft's `savedAt`, 0 for an unstamped one, null for none. */
export function draftBaseOf(loaded: Stamped | null | undefined): number | null {
  if (!loaded) return null;
  return typeof loaded.savedAt === 'number' ? loaded.savedAt : 0;
}

/** NEW UI strings (2026-11-18). */
export const DRAFT_CONFLICT_TEXT = {
  message: 'This draft changed elsewhere. Reload to see it. Changes made in this tab since then are not saved.',
  reload: 'Reload',
} as const;
