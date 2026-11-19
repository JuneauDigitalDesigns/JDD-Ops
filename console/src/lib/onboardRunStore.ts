// The provisioning run, held outside React so it outlives the runbook that started it.
//
// Build's steps are an AnimatePresence keyed on the step, so moving from Onboard to Intake or
// Studio unmounts the whole runbook. While the run lived in useOnboardRun's state, that threw
// away the live log mid-run: onboard.js carried on (the route never kills it), the reader loop
// kept reading into a component that was gone, and coming back showed a fresh launch screen
// with a Run button on it. This module is the run's home instead, one entry per client, for the
// life of the tab:
//
//   · the stream writes here, so it keeps going with no runbook on screen;
//   · a runbook that mounts reads the entry back: the log so far, still streaming;
//   · `launch` refuses while a run is on, so coming back can never start a second one;
//   · a run that ends with no runbook on screen keeps its result in `unseen`, and the next
//     runbook to mount opens on it and closes the loop (refetch, tick "Launch onboard.js").
//
// Plain TypeScript, no React: useOnboardRun is a thin useSyncExternalStore over it, and the
// tests drive it directly with a fake fetch.

import { initRunState, reduceRun, type RunState } from './onboard-parse';
import type { ReceptionistMode } from './types';

export type RunResult = { ok: boolean; dryRun: boolean };

export interface RunEntry {
  run: RunState | null;
  running: boolean;
  /** The toggle: what the next run does. Kept here so it survives the runbook remounting. */
  dryRun: boolean;
  receptionist: ReceptionistMode | undefined;
  /** A run that ended while no runbook was on screen, until one mounts and takes it. */
  unseen: RunResult | null;
}

type UnloadTarget = {
  addEventListener: (type: 'beforeunload', fn: (e: BeforeUnloadEvent) => void) => void;
  removeEventListener: (type: 'beforeunload', fn: (e: BeforeUnloadEvent) => void) => void;
};

export interface StoreDeps {
  fetch?: typeof fetch;
  /** Where the close-tab warning goes. Defaults to `window` in a browser. */
  unloadTarget?: UnloadTarget | null;
}

/** What a server render sees. The run only ever starts from a click, so it is never real. */
export const IDLE_ENTRY: RunEntry = Object.freeze({
  run: null,
  running: false,
  dryRun: true,
  receptionist: undefined,
  unseen: null,
}) as RunEntry;

export function createOnboardRunStore(deps: StoreDeps = {}) {
  const entries = new Map<string, RunEntry>();
  const listeners = new Map<string, Set<() => void>>();
  /** Completion handlers of runbooks on screen, latest last. Only the latest is told. */
  const watchers = new Map<string, ((r: RunResult) => void)[]>();

  const doFetch: typeof fetch = (...args) => (deps.fetch ?? globalThis.fetch)(...args);
  const unloadTarget = (): UnloadTarget | null =>
    deps.unloadTarget !== undefined
      ? deps.unloadTarget
      : typeof window !== 'undefined' ? window : null;

  function update(slug: string, patch: Partial<RunEntry>) {
    const cur = entries.get(slug) ?? { ...IDLE_ENTRY };
    // A new object every change: useSyncExternalStore compares snapshots by identity.
    entries.set(slug, { ...cur, ...patch });
    for (const fn of listeners.get(slug) ?? []) fn();
  }

  /** Creates the entry once, with the client's stated mode. Never notifies, so it's safe in render. */
  function ensure(slug: string, defaults: { receptionist?: ReceptionistMode }): RunEntry {
    let e = entries.get(slug);
    if (!e) {
      e = { ...IDLE_ENTRY, receptionist: defaults.receptionist };
      entries.set(slug, e);
    }
    return e;
  }

  function get(slug: string): RunEntry | undefined {
    return entries.get(slug);
  }

  function subscribe(slug: string, fn: () => void): () => void {
    let set = listeners.get(slug);
    if (!set) listeners.set(slug, (set = new Set()));
    set.add(fn);
    return () => { set!.delete(fn); };
  }

  /** A runbook on screen registers here to be told when the run ends. */
  function watch(slug: string, onComplete: (r: RunResult) => void): () => void {
    const list = watchers.get(slug) ?? [];
    list.push(onComplete);
    watchers.set(slug, list);
    return () => {
      const cur = watchers.get(slug) ?? [];
      const i = cur.lastIndexOf(onComplete);
      if (i >= 0) cur.splice(i, 1);
    };
  }

  /** The result of a run that ended off screen, once. */
  function takeUnseen(slug: string): RunResult | null {
    const r = entries.get(slug)?.unseen ?? null;
    if (r) update(slug, { unseen: null });
    return r;
  }

  function finish(slug: string, result: RunResult) {
    const list = watchers.get(slug) ?? [];
    const latest = list[list.length - 1];
    if (latest) latest(result);
    else update(slug, { unseen: result });
  }

  // A run creates real resources. Warn on tab close / reload while one is in flight, whether or
  // not the runbook is on screen: a reload loses the log even though onboard.js keeps going.
  const warn = (e: BeforeUnloadEvent) => {
    e.preventDefault();
    e.returnValue = '';
  };
  let guarded = 0;
  function guard(on: boolean) {
    const t = unloadTarget();
    if (!t) return;
    if (on) { if (guarded++ === 0) t.addEventListener('beforeunload', warn); }
    else if (--guarded === 0) t.removeEventListener('beforeunload', warn);
  }

  /**
   * Starts onboard.js for this client with the entry's dry-run and receptionist settings.
   * Resolves false, and starts nothing, if a run for this client is already on.
   *
   * The stream handling is useOnboardRun's original, moved unchanged apart from where it writes.
   */
  async function launch(slug: string): Promise<boolean> {
    const start = entries.get(slug) ?? { ...IDLE_ENTRY };
    if (start.running) return false;
    const { dryRun, receptionist } = start;

    let acc = initRunState();
    if (dryRun) acc = reduceRun(acc, '=== DRY RUN MODE ===');
    update(slug, { running: true, run: acc, unseen: null });
    guard(true);

    let exit: number | null = null;
    try {
      const res = await doFetch('/api/runbook/onboard', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slug, dryRun, receptionist }),
      });
      if (!res.body) throw new Error('No response stream.');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const parts = buf.split('\n');
        buf = parts.pop() ?? '';
        for (const part of parts) {
          if (!part.trim()) continue;
          let ev: { type: string; line?: string; message?: string; command?: string; code?: number };
          try { ev = JSON.parse(part); } catch { continue; }
          if (ev.type === 'start') acc = reduceRun(acc, `$ ${ev.command}`);
          else if (ev.type === 'log' && ev.line != null) acc = reduceRun(acc, ev.line);
          else if (ev.type === 'error') acc = { ...reduceRun(acc, ev.message ?? 'Error'), failed: acc.failed ?? { label: 'onboard.js', message: ev.message ?? 'Error' } };
          else if (ev.type === 'exit') exit = ev.code ?? 1;
        }
        update(slug, { run: acc });
      }
    } catch (err) {
      // A bare "Failed to fetch" is the browser's way of saying the dev server didn't answer —
      // say so, since it's indistinguishable from an onboard.js failure in the raw text.
      const raw = err instanceof Error ? err.message : 'Run failed.';
      const network = err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(raw);
      const message = network
        ? 'Couldn’t reach the console dev server, so onboard.js was never started. Check that the dev server is still running, then try again.'
        : raw;
      acc = { ...reduceRun(acc, message), failed: acc.failed ?? { label: network ? 'Dev server' : 'Run', message } };
      exit = 1;
    } finally {
      update(slug, { run: acc, running: false });
      guard(false);
      const ok = acc.onboarded && !acc.failed && (exit === 0 || exit === null);
      finish(slug, { ok, dryRun });
    }
    return true;
  }

  return {
    ensure,
    get,
    subscribe,
    watch,
    takeUnseen,
    launch,
    setDryRun: (slug: string, v: boolean) => update(slug, { dryRun: v }),
    setReceptionist: (slug: string, m: ReceptionistMode) => update(slug, { receptionist: m }),
    reset: (slug: string) => update(slug, { run: null }),
  };
}

export type OnboardRunStore = ReturnType<typeof createOnboardRunStore>;

/** The tab's one store. Module scope is what lets a run outlive every component. */
export const onboardRuns = createOnboardRunStore();
