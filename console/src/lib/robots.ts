/**
 * robots.txt, for the lead scan (sales tool, 2026-11-14). The scan reads a business's site only
 * with the owner's permission AND only where its robots.txt allows.
 *
 * RFC 9309: the group for the most specific matching user-agent token applies, else `*`; within
 * it the longest matching Allow/Disallow rule wins, Allow on a tie; `*` matches any run and a
 * trailing `$` anchors the end. Paths are compared percent-decoded where safe. No group, no rules:
 * everything is allowed. A robots.txt that answers 4xx allows everything; one that cannot be
 * fetched (5xx, network) allows NOTHING, as the RFC says ("complete disallow").
 *
 * Pure, CLIENT-SAFE: the fetch lives in lib/leadScan.ts.
 */

interface Rule { allow: boolean; pattern: string }
interface Group { agents: string[]; rules: Rule[] }

export interface Robots {
  groups: Group[];
}

/** Parse robots.txt text. Unknown lines are ignored; nothing here throws. */
export function parseRobots(text: string): Robots {
  const groups: Group[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const raw of (text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === 'allow' || key === 'disallow') {
      // "Disallow:" with no path disallows nothing.
      if (!value) continue;
      current.rules.push({ allow: key === 'allow', pattern: value });
    }
  }
  return { groups };
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s.replace(/%2F/gi, '%252F'));
  } catch {
    return s;
  }
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = body.split('*').map((part) => safeDecode(part).replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  return new RegExp(`^${re}${anchored ? '$' : ''}`).test(path);
}

/** The group that applies to `agent` (a product token such as "site-scan"), else `*`'s. */
function groupFor(robots: Robots, agent: string): Rule[] {
  const token = agent.toLowerCase();
  const named = robots.groups.filter((g) => g.agents.some((a) => a !== '*' && token.startsWith(a)));
  const chosen = named.length ? named : robots.groups.filter((g) => g.agents.includes('*'));
  return chosen.flatMap((g) => g.rules);
}

/** May `agent` fetch `url` under these rules? */
export function isAllowed(robots: Robots, agent: string, url: string): boolean {
  let path: string;
  try {
    const u = new URL(url);
    path = safeDecode(u.pathname) + u.search;
  } catch {
    return false;
  }
  if (path === '/robots.txt') return true;
  let best: Rule | null = null;
  for (const rule of groupFor(robots, agent)) {
    if (!matches(rule.pattern, path)) continue;
    const len = rule.pattern.length;
    if (!best || len > best.pattern.length || (len === best.pattern.length && rule.allow && !best.allow)) best = rule;
  }
  return best ? best.allow : true;
}

/** Everything allowed (robots.txt absent: a 4xx). */
export const ALLOW_ALL: Robots = { groups: [] };
/** Nothing allowed (robots.txt unreachable: a 5xx or a network failure). */
export const DISALLOW_ALL: Robots = { groups: [{ agents: ['*'], rules: [{ allow: false, pattern: '/' }] }] };
