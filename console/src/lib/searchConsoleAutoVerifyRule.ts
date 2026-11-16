/**
 * When a deploy verifies the site in Search Console, and how it waits (D1, Xander, 2026-11-16:
 * every site is verified at go-live, so Google's data exists from day one). Pure: the setup that
 * calls Google is ./searchConsoleSetup.ts, which is server-only.
 */

/** How often to look for the token file while Vercel builds, and when to give up. */
export const AUTO_VERIFY_INTERVAL_MS = 20_000;
export const AUTO_VERIFY_TIMEOUT_MS = 15 * 60_000;

export type AutoVerifyDecision =
  | { verify: true; property: string }
  | { verify: false; reason: 'no-live-address' | 'already-verified' };

/**
 * `property` is the live address's URL-prefix property (null when Vercel reports none);
 * `profileProperty` is the one the site's search profile was verified for. A different address
 * (a custom domain attached since) is a new property and is verified too.
 */
export function decideAutoVerify(args: { property: string | null; profileProperty: string | null }): AutoVerifyDecision {
  if (!args.property) return { verify: false, reason: 'no-live-address' };
  if (args.profileProperty === args.property) return { verify: false, reason: 'already-verified' };
  return { verify: true, property: args.property };
}

/**
 * Wait until the new build serves JDD's token file. A check that throws counts as "not yet".
 * Returns false after the timeout; the next deploy tries again.
 */
export async function waitUntilServed(args: {
  check: () => Promise<boolean>;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  intervalMs?: number;
  timeoutMs?: number;
}): Promise<boolean> {
  const now = args.now ?? (() => Date.now());
  const sleep = args.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const interval = args.intervalMs ?? AUTO_VERIFY_INTERVAL_MS;
  const deadline = now() + (args.timeoutMs ?? AUTO_VERIFY_TIMEOUT_MS);
  for (;;) {
    if (await args.check().catch(() => false)) return true;
    if (now() >= deadline) return false;
    await sleep(interval);
  }
}
