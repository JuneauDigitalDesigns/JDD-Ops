// Which trades' sites show a job's before photo beside it (@jdd/schema v1.41.0, Project.before;
// Xander, 2026-11-18). Only pressure washing's Before and After section draws the pair today, so the
// intake offers a before photo only there: on any other trade it would be collected and never shown.
// The agency's onboarding form keeps the same list (app/lib/before-after.ts) for its own upload step.
export const BEFORE_AFTER_VERTICALS: ReadonlySet<string> = new Set(['pressure-washing']);

export function showsBeforeAfter(vertical: string | null | undefined): boolean {
  return !!vertical && BEFORE_AFTER_VERTICALS.has(vertical);
}
