// A provisioning run keeps its live log when you leave Build's Onboard step (Xander, 2026-11-19).
//
// Build's steps unmount the runbook on every switch (AnimatePresence keys on the step). While the
// run lived in useOnboardRun's React state, moving to Intake or Studio mid-run threw the log away:
// onboard.js kept going on the server, and coming back showed a fresh launch screen with a Run
// button on it, one click from starting a second run against half-made resources. What has to
// stay true now:
// - the run keeps streaming with no runbook on screen, and coming back shows every line so far
//   and keeps streaming;
// - coming back never starts a second run;
// - a run that ended while you were away still closes its loop (refetch, the tick on "Launch
//   onboard.js"), exactly once, and the runbook opens on its result;
// - the close-tab warning holds for the whole run, on screen or not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createOnboardRunStore, IDLE_ENTRY } from '../src/lib/onboardRunStore.ts';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');

const SLUG = 'acme';
const settle = () => new Promise((r) => setTimeout(r, 0));

/** The /api/runbook/onboard route, held open: each test writes its NDJSON when it chooses. */
function fakeRoute() {
  const calls = [];
  let controller = null;
  const enc = new TextEncoder();
  const fetch = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return { body: new ReadableStream({ start(c) { controller = c; } }) };
  };
  return {
    fetch,
    calls,
    log: async (line) => { controller.enqueue(enc.encode(JSON.stringify({ type: 'log', line }) + '\n')); await settle(); },
    exit: async (code = 0) => {
      controller.enqueue(enc.encode(JSON.stringify({ type: 'exit', code }) + '\n'));
      controller.close();
      await settle();
    },
  };
}

/** A window stand-in that counts the beforeunload listeners on it. */
function fakeWindow() {
  const fns = new Set();
  return {
    addEventListener: (type, fn) => { if (type === 'beforeunload') fns.add(fn); },
    removeEventListener: (type, fn) => { if (type === 'beforeunload') fns.delete(fn); },
    get guarded() { return fns.size; },
  };
}

/** What a mounted runbook does: subscribe to the entry and watch for the end. */
function mount(store, onComplete = () => {}) {
  let renders = 0;
  const unsubscribe = store.subscribe(SLUG, () => { renders++; });
  const unwatch = store.watch(SLUG, onComplete);
  const missed = store.takeUnseen(SLUG);
  if (missed) onComplete(missed);
  return {
    get renders() { return renders; },
    unmount: () => { unsubscribe(); unwatch(); },
  };
}

test('the run keeps streaming with nobody on screen, and coming back shows every line', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure(SLUG, { receptionist: 'forwarded' });

  const first = mount(store);
  const done = store.launch(SLUG);
  await route.log('[step 1/10] Validating intake');
  assert.ok(first.renders > 0, 'the runbook on screen re-renders as lines arrive');

  // Move to Studio: the runbook unmounts mid-run.
  first.unmount();
  await route.log('[step 2/10] Creating GitHub repo');
  await route.log('  ✓ repo created');

  // Back to Onboard: the entry still has the whole log, and the run is still on.
  const back = mount(store);
  const entry = store.get(SLUG);
  assert.equal(entry.running, true);
  assert.deepEqual(
    entry.run.log.filter((l) => !l.startsWith('=== DRY')),
    ['[step 1/10] Validating intake', '[step 2/10] Creating GitHub repo', '  ✓ repo created'],
  );

  // And it keeps streaming to the runbook that came back.
  const before = back.renders;
  await route.log('[step 3/10] Writing schema');
  assert.ok(back.renders > before);
  assert.equal(store.get(SLUG).run.log.at(-1), '[step 3/10] Writing schema');

  await route.exit(0);
  assert.equal(await done, true);
  assert.equal(store.get(SLUG).running, false);
  back.unmount();
});

test('coming back never starts a second run', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure(SLUG, {});
  const done = store.launch(SLUG);
  await route.log('[step 1/10] Validating intake');

  // A second press (or a stale launch screen) while the run is on starts nothing.
  const second = store.launch(SLUG);
  assert.equal(route.calls.length, 1, 'one POST to /api/runbook/onboard');
  assert.equal(await Promise.race([second, settle().then(() => 'still pending')]), false);

  await route.exit(0);
  await done;
  // Once it's over, a new run may start.
  const again = store.launch(SLUG);
  assert.equal(route.calls.length, 2);
  await route.exit(0);
  await again;
});

test('a run that ends off screen closes its loop once, when the runbook comes back', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure(SLUG, { receptionist: 'forwarded' });
  store.setDryRun(SLUG, false);

  const heard = [];
  const first = mount(store, (r) => heard.push(['first', r]));
  const done = store.launch(SLUG);
  first.unmount();
  await route.log('ONBOARDED: acme');
  await route.exit(0);
  await done;

  assert.deepEqual(heard, [], 'nobody was on screen to hear it');
  assert.deepEqual(store.get(SLUG).unseen, { ok: true, dryRun: false });

  const back = mount(store, (r) => heard.push(['back', r]));
  assert.deepEqual(heard, [['back', { ok: true, dryRun: false }]]);
  assert.equal(store.get(SLUG).unseen, null);
  back.unmount();

  // Taken once: a later visit doesn't tick it again.
  mount(store, (r) => heard.push(['later', r])).unmount();
  assert.equal(heard.length, 1);
});

test('a run that ends on screen tells the runbook on screen, and leaves nothing waiting', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure(SLUG, {});
  const heard = [];
  // During Build's slide the leaving runbook can still be mounted: only the newest is told.
  const leaving = mount(store, (r) => heard.push(['leaving', r]));
  const shown = mount(store, (r) => heard.push(['shown', r]));
  const done = store.launch(SLUG);
  await route.exit(1);
  await done;
  assert.deepEqual(heard, [['shown', { ok: false, dryRun: true }]]);
  assert.equal(store.get(SLUG).unseen, null);
  leaving.unmount();
  shown.unmount();
});

test('the dry-run and receptionist choices survive the runbook remounting, and the run uses them', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure(SLUG, { receptionist: undefined });
  store.setDryRun(SLUG, false);
  store.setReceptionist(SLUG, 'published');
  // A remount calls ensure again with the client's defaults: it must not reset the choices.
  store.ensure(SLUG, { receptionist: undefined });
  assert.equal(store.get(SLUG).dryRun, false);
  assert.equal(store.get(SLUG).receptionist, 'published');

  const done = store.launch(SLUG);
  assert.deepEqual(route.calls[0].body, { slug: SLUG, dryRun: false, receptionist: 'published' });
  await route.exit(0);
  await done;
});

test('the close-tab warning holds for the whole run, with or without the runbook on screen', async () => {
  const route = fakeRoute();
  const win = fakeWindow();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: win });
  store.ensure(SLUG, {});
  assert.equal(win.guarded, 0);
  const done = store.launch(SLUG);
  assert.equal(win.guarded, 1, 'on as the run starts');
  await route.log('[step 1/10] Validating intake');
  assert.equal(win.guarded, 1, 'still on with nothing mounted');
  await route.exit(0);
  await done;
  assert.equal(win.guarded, 0, 'off when it ends');
});

test('each client has its own run', async () => {
  const route = fakeRoute();
  const store = createOnboardRunStore({ fetch: route.fetch, unloadTarget: null });
  store.ensure('acme', {});
  store.ensure('other', {});
  const done = store.launch('acme');
  await route.log('[step 1/10] Validating intake');
  assert.equal(store.get('other').running, false);
  assert.equal(store.get('other').run, null);
  await route.exit(0);
  await done;
});

test('a snapshot changes identity on every change and only then', () => {
  const store = createOnboardRunStore({ fetch: () => { throw new Error('no fetch'); }, unloadTarget: null });
  const a = store.ensure(SLUG, {});
  assert.equal(store.get(SLUG), a, 'reading twice gives the same object');
  store.ensure(SLUG, {});
  assert.equal(store.get(SLUG), a, 'ensure on an existing entry changes nothing');
  store.setDryRun(SLUG, false);
  assert.notEqual(store.get(SLUG), a);
  assert.equal(IDLE_ENTRY.running, false);
  assert.throws(() => { IDLE_ENTRY.running = true; });
});

test('the hook reads the store, and the runbook opens on a run', () => {
  const hook = read('src/lib/useOnboardRun.ts');
  // The run is not React state any more, so unmounting can't drop it.
  assert.doesNotMatch(hook, /useState/);
  assert.match(hook, /useSyncExternalStore\(\s*subscribe,/);
  assert.match(hook, /onboardRuns\.ensure\(slug,/);
  assert.match(hook, /onboardRuns\.watch\(slug,/);
  assert.match(hook, /const missed = onboardRuns\.takeUnseen\(slug\);\s*if \(missed\) completeRef\.current\(missed\);/);
  assert.match(hook, /openOnRun: entry\.running \|\| entry\.unseen != null/);
  assert.doesNotMatch(hook, /fetch\(/, 'the stream lives in the store');

  const ow = read('src/components/onboard/OnboardWizard.tsx');
  const runAt = ow.indexOf('const run = useOnboardRun(');
  const cursorAt = ow.indexOf('const [cursor, setCursor]');
  assert.ok(runAt > 0 && runAt < cursorAt, 'the run is read before the cursor is chosen');
  assert.match(ow, /const launchStep = nodes\.find\(\(x\) => x\.step\.launch\);/);
  assert.match(ow, /const \[openedOnRun\] = useState\(\(\) => run\.openOnRun && launchStep != null\);/);
  assert.match(ow, /openedOnRun \? launchStep!\.step\.id : phaseStart\(nodes, done, initialPhase\)/);
  assert.match(ow, /useState<'steps' \| 'launch'>\(openedOnRun \? 'launch' : 'steps'\)/);

  // The completion that waited must land on loaded ticks, not race them.
  const tool = read('src/components/client/OnboardTool.tsx');
  assert.match(tool, /if \(loading \|\| !stateLoaded\) \{/);
});

test('the launch screen still hides its Run button while a run is on', () => {
  const launch = read('src/components/onboard/OnboardLaunch.tsx');
  assert.match(launch, /\{\/\* ── Controls ─+ \*\/\}\s*\{!running && \(/);
  assert.match(launch, /\{running && state && \(/);
  assert.match(launch, /<LiveLog lines=\{state\.log\} \/>/);
});
