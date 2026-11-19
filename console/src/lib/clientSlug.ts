/**
 * The console's one rule for a client slug: letters, digits, "_" and "-". The test clients start
 * with "_" (_e2e_test_starter, _e2e_test_growth). No dots or slashes, so a slug can never step out
 * of clients/. Its own module, free of Node and server-only imports, so a route and a test can both
 * import it; lib/export.ts re-exports it for its existing callers.
 */
export function isValidSlug(slug: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(slug);
}
