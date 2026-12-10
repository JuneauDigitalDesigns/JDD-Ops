/**
 * Retell's current list endpoints.
 *
 * Retell retired `GET /list-agents` and `POST /v2/list-calls` (both answer 400 "Deprecated API
 * usage is no longer supported", seen 2026-12-10). Their replacements differ in three ways:
 *
 *   - POST, with the rows in `items`, plus `has_more` and `pagination_key`;
 *   - one row per agent, not one per agent version;
 *   - leaner rows. An agent's settings (`max_call_duration_ms`) come from `get-agent`, a call's
 *     transcript from `get-call`.
 *
 * An answer without `items` throws. An empty list would read as "this account has no agents".
 */

const RETELL_API = 'https://api.retellai.com';
const PAGE_SIZE = 1000;
const MAX_PAGES = 50;

async function listAll(path, apiKey, body) {
  const out = [];
  let paginationKey;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(`${RETELL_API}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, limit: PAGE_SIZE, ...(paginationKey ? { pagination_key: paginationKey } : {}) }),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Retell ${path} returned ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
    const answer = await res.json();
    if (!Array.isArray(answer?.items)) throw new Error(`Retell ${path}: the answer has no items list`);
    out.push(...answer.items);
    if (!answer.has_more) return out;
    if (!answer.pagination_key) throw new Error(`Retell ${path}: more pages, but no pagination_key`);
    paginationKey = answer.pagination_key;
  }
  throw new Error(`Retell ${path}: more than ${MAX_PAGES * PAGE_SIZE} rows`);
}

/** Every voice agent on the account: `{ agent_id, agent_name, … }`, one row each. */
export function listVoiceAgents(apiKey) {
  return listAll('/v2/list-agents', apiKey, {
    filter_criteria: { channel: { type: 'string', op: 'eq', value: 'voice' } },
  });
}

/** Every call on the account, newest first. */
export function listCalls(apiKey) {
  return listAll('/v3/list-calls', apiKey, { sort_order: 'descending' });
}
