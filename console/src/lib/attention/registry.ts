import type { AttentionSource } from './types';
import { callReconcile } from './sources/callReconcile';

/**
 * Every feature-owned source for the home page's Needs attention list.
 *
 * A feature adds its item by writing one file in ./sources (exporting an `AttentionSource`) and
 * adding one import and one entry here. Nothing else changes: /api/briefing runs this list
 * through runAttentionSources and the home page groups and renders whatever comes back.
 *
 * The briefing's own items (sweep findings, failing payments, never-swept clients, tickets) are
 * built in the route from data it already loads for the Money panel and the lede, so they don't
 * read the same KV twice.
 *
 * Each source:
 *   - reads cheaply: KV only, no vendor APIs (the home page opens on every visit);
 *   - throws when it can't read, never returns [] for "couldn't tell" (see run.ts);
 *   - carries a `name` approved word for word, shown as "Couldn’t check {name}";
 *   - imports nothing `server-only` at the top level. The suite (home-briefing.test.mjs) loads
 *     this registry under plain node to check every source's shape, and 'server-only' throws
 *     there. Import the KV reader inside `read()` with a dynamic `await import(...)`.
 */
export const ATTENTION_SOURCES: AttentionSource[] = [
  // Client calls missing from their call log (the agency's missed-call reconcile).
  callReconcile,
];
