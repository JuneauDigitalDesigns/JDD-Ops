// The onboarding runbook is Build's step 3 (Xander, 2026-11-18).
//
// It was its own tool at /c/{slug}/onboard, a fourth tab in the client's top bar. It is now
// 1 Intake · 2 Studio · 3 Onboard inside Build, at /c/{slug}/build?step=onboard, and the top bar
// reads Build · Manage · Account. What has to stay true:
// - the pills never skip a gate: Studio opens from Intake only through "Approve · open Studio",
//   and Onboard stays shut when the shell says so;
// - every old link still lands: /c/{slug}/onboard (with its query) and the client home;
// - nothing links to the old route any more;
// - the runbook looks as it did: Build wraps everything in the client's preview palette;
// - its progress is the same /api/state record, untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

import {
  BUILD_STEPS, STUDIO_STEP, ONBOARD_STEP, buildPills, onboardHref, siteStepHref, phaseHref, toolHref, asksForOnboard, phaseFrom,
} from '../src/lib/buildSteps.ts';
import { flatten, phaseStart } from '../src/lib/runbook-nav.ts';
import { buildRunbook } from '../src/lib/runbook-content.ts';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');

const OPEN = { enabled: true, reason: null };
const SHUT = { enabled: false, reason: 'No readable site.ts yet. Build or import an intake first.' };
const view = (pills) => pills.map((p) => `${p.id}:${p.look}${p.clickable ? '+' : ''}`);

test('three pills, in order: Intake, Studio, Onboard (a trade mockup adds Promote)', () => {
  // Site builds (2026-11-27): Promote is a trade mockup's fourth step; every other client has three.
  assert.deepEqual(BUILD_STEPS.map((s) => s.label), ['Intake', 'Studio', 'Onboard', 'Promote']);
  assert.deepEqual(view(buildPills({ active: 'intake', siteStep: 'intake', onboard: OPEN })).map((p) => p.split(':')[0]), ['intake', 'studio', 'onboard']);
  assert.deepEqual(
    view(buildPills({ active: 'intake', siteStep: 'intake', onboard: OPEN, promote: { enabled: false, reason: 'Opens once Onboard has saved an order.' } })),
    ['intake:active', 'studio:todo', 'onboard:open+', 'promote:todo'],
  );
  assert.equal(BUILD_STEPS[ONBOARD_STEP].id, 'onboard');
  assert.equal(BUILD_STEPS[STUDIO_STEP].id, 'studio');
});

test('the pills never skip a gate', () => {
  // On Intake, Studio opens only through "Approve · open Studio"; Onboard opens any time.
  assert.deepEqual(view(buildPills({ active: 'intake', siteStep: 'intake', onboard: OPEN })), ['intake:active', 'studio:todo', 'onboard:open+']);
  assert.deepEqual(view(buildPills({ active: 'studio', siteStep: 'studio', onboard: OPEN })), ['intake:done+', 'studio:active', 'onboard:open+']);
  // From Onboard, Studio is a step back only when that is where you came from.
  assert.deepEqual(view(buildPills({ active: 'onboard', siteStep: 'studio', onboard: OPEN })), ['intake:done+', 'studio:done+', 'onboard:active']);
  assert.deepEqual(view(buildPills({ active: 'onboard', siteStep: 'intake', onboard: OPEN })), ['intake:done+', 'studio:todo', 'onboard:active'],
    'Onboard is never a way round the approval');
  // Shut by the shell: the old tab's reason becomes the pill's tooltip.
  const shut = buildPills({ active: 'studio', siteStep: 'studio', onboard: SHUT });
  assert.deepEqual(view(shut), ['intake:done+', 'studio:active', 'onboard:todo']);
  assert.equal(shut[ONBOARD_STEP].title, SHUT.reason);
});

test('URLs: Onboard is ?step=onboard, a phase rides along, and leaving drops both', () => {
  assert.equal(onboardHref('acme'), '/c/acme/build?step=onboard');
  assert.equal(onboardHref('acme', { phase: 'gbp', site: 'site-2' }), '/c/acme/build?step=onboard&phase=gbp&site=site-2');
  assert.equal(onboardHref('acme', new URLSearchParams('step=intake&x=1')), '/c/acme/build?step=onboard&x=1');
  assert.equal(siteStepHref('/c/acme/build', new URLSearchParams('step=onboard&phase=gbp&site=site-2')), '/c/acme/build?site=site-2');
  assert.equal(siteStepHref('/c/acme/build', new URLSearchParams('step=onboard')), '/c/acme/build');
  assert.equal(phaseHref('/c/acme/build', new URLSearchParams('step=onboard&phase=provision'), 'analytics'), '/c/acme/build?step=onboard&phase=analytics');
  assert.equal(asksForOnboard(new URLSearchParams('step=onboard')), true);
  assert.equal(asksForOnboard(new URLSearchParams('step=studio')), false);
  assert.equal(phaseFrom(new URLSearchParams('step=onboard&phase=gbp')), 'gbp');
  assert.equal(phaseFrom(new URLSearchParams('step=onboard&phase=')), null);
  assert.deepEqual(['build', 'onboard', 'manage', 'account'].map((t) => toolHref('acme', t)),
    ['/c/acme/build', '/c/acme/build?step=onboard', '/c/acme/manage', '/c/acme/account']);
});

test('an old /c/{slug}/onboard link redirects permanently to the Onboard step, query kept', async () => {
  const page = await import(pathToFileURL(path.join(CONSOLE, 'src/app/c/[slug]/onboard/page.tsx')).href);
  const caught = (() => {
    try { page.default({ params: { slug: 'acme' }, searchParams: { phase: 'review-voice', x: ['1', '2'] } }); } catch (e) { return e; }
    return null;
  })();
  assert.ok(caught, 'it redirects');
  const [kind, , url, status] = caught.digest.split(';');
  assert.equal(kind, 'NEXT_REDIRECT');
  assert.equal(url, '/c/acme/build?step=onboard&phase=review-voice&x=1&x=2');
  assert.equal(status, '308', 'permanent');
  assert.equal(existsSync(path.join(CONSOLE, 'src/app/c/[slug]/onboard/layout.tsx')), false, 'no chrome left for a page that only redirects');
});

test('the client home lands mid-onboarding clients on the Onboard step', () => {
  const home = read('src/app/c/[slug]/page.tsx');
  assert.match(home, /redirect\(onboardHref\(params\.slug\)\);\n\}/, 'the last fallback');
  assert.doesNotMatch(home, /\/onboard`/);
});

test('the top bar is Build · Manage · Account, and the shortcuts use the new address', () => {
  const sw = read('src/components/shell/ToolSwitcher.tsx');
  const tools = sw.slice(sw.indexOf('const TOOLS = ['), sw.indexOf('] as const;', sw.indexOf('const TOOLS = [')));
  assert.deepEqual([...tools.matchAll(/id: '([a-z]+)'/g)].map((m) => m[1]), ['build', 'manage', 'account']);
  assert.match(read('src/components/CommandPalette.tsx'), /router\.push\(tool \? toolHref\(ctx\.slug, tool\)/);
  assert.match(read('src/components/picker/ClientCard.tsx'), /href=\{toolHref\(slug, tool\)\}/);
});

/** Every console source file, for the link sweep. */
function sources(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = path.join(dir, n);
    return statSync(p).isDirectory() ? sources(p) : /\.(tsx?|mjs)$/.test(n) ? [p] : [];
  });
}

test('nothing links to the old route', () => {
  const offenders = [];
  for (const f of sources(path.join(CONSOLE, 'src'))) {
    const rel = path.relative(CONSOLE, f).replace(/\\/g, '/');
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    // A path built to /c/{slug}/onboard, or a tool link made from a tool id (which used to produce it).
    if (/\/onboard[`'"?]/.test(code.replace(/\/api\/(runbook\/)?onboard/g, ''))) offenders.push(`${rel}: /onboard`);
    if (/`\/c\/\$\{[^}]+\}\/\$\{(tool|id)\}`/.test(code)) offenders.push(`${rel}: /c/\${slug}/\${tool}`);
  }
  // Two build a path from a tool id on purpose: the ToolSwitcher, whose tabs don't include Onboard
  // (above), and toolHref itself, which sends Onboard to Build.
  const owners = ['src/components/shell/ToolSwitcher.tsx', 'src/lib/buildSteps.ts'];
  assert.deepEqual(offenders.filter((o) => !owners.some((f) => o.startsWith(f))), []);
});

test('Build renders the runbook as step 3, in its own chrome, and Studio is reached by id', () => {
  const w = read('src/app/c/[slug]/build/BuildWizard.tsx');
  // A trade mockup's Onboard is the close wizard instead (site builds, 2026-11-27): never the runbook.
  // Above the runbook, what it will refuse (build-next-onboard.test.mjs, 2026-11-27).
  assert.match(w, /\{step === 'onboard' && !isMockup && \(\s*<div className="onboard-chrome relative flex h-full flex-col text-fg" data-onboard-step>\s*<div className="dotfield" aria-hidden \/>\s*\{onboardMessage && \([\s\S]{0,400}?\)\}\s*<OnboardTool slug=\{slug\} phase=\{phaseFrom\(searchParams\)\} onPhaseChange=\{showPhase\} \/>/);
  assert.match(w, /<NavSlot>\s*\{\(step === 'onboard' \|\| step === 'promote'\) && stepNav\}/, 'the pills sit above the runbook, as above Intake');
  assert.match(w, /const onOnboard = onboardGate\.enabled && asksForOnboard\(searchParams\);/, 'the URL opens it');
  // Onboard is always open since 2026-11-27; the shell's gate is said inside the step instead.
  assert.match(w, /const onboardGate = ONBOARD_ALWAYS_OPEN;/);
  assert.match(w, /useState\(exported \? STUDIO_STEP : INTAKE_STEP\)/, 'Build still opens on Studio when exported, else Intake');
  assert.match(w, /onDone=\{\(\) => go\(STUDIO_STEP\)\}/);
  assert.doesNotMatch(w, /\bSTEPS\.length - 1/, 'Studio is no longer the last step');
  assert.match(w, /const pills = buildPills\(\{ active: step, siteStep, onboard: onboardGate, promote: promoteGate \}\);/);
  assert.match(w, /onClick=\{\(\) => p\.clickable && go\(i\)\}/, 'a pill opens only what buildPills allows');
  // Undo and redo stay Intake and Studio only.
  assert.match(w, /const activeUndo = step === 'studio' \? studioHistory\.undo : step === 'intake' \? intakeHistory\.undo : null;/);
});

test('the runbook keeps the console palette inside Build\'s client-preview scope', () => {
  const css = read('src/app/globals.css');
  const rootAt = css.indexOf(':root,\n.onboard-chrome {');
  assert.ok(rootAt > 0, '.onboard-chrome takes the root token block itself, not a copy');
  const root = css.slice(rootAt, css.indexOf('\n}', rootAt));
  const studioAt = css.indexOf('  .studio-chrome {');
  const studio = css.slice(studioAt, css.indexOf('\n  }', studioAt));
  const names = (block) => new Set([...block.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((m) => m[1]));
  const swapped = [...names(studio)].filter((n) => names(root).has(n));
  assert.ok(swapped.includes('--accent') && swapped.includes('--bg') && swapped.includes('--rule'), swapped.join(', '));
  assert.match(css, /\.studio-chrome :where\(h1, h2, h3, h4, h5, h6\):where\(:not\(\.onboard-chrome \*\)\) \{/, 'its headings keep the console heading base');
});

test('the Studio heading rule keeps the specificity of one class, so utilities still win', () => {
  // Tailwind's @layer is not a CSS cascade layer: this rule and .font-display are plain CSS, and
  // the utility wins only by coming later at equal specificity. The first cut excluded the runbook
  // with a bare :not(), which outranked .font-display and restyled the Intake's headings
  // (caught in this PR's own screenshots).
  const css = read('src/app/globals.css');
  const rules = [...css.matchAll(/^\s*(\.studio-chrome [^{]*)\{/gm)].map((m) => m[1].trim());
  assert.ok(rules.length > 0);
  const specificity = (sel) => {
    const bare = sel.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '');
    return (bare.match(/\.[a-z-]+|:(?!where)[a-z-]+/g) ?? []).length;
  };
  // The one exception outranks utilities on purpose: a SITE's main headings (h1/h2 carrying
  // .font-heading, which only the site's own components use) take the client's font weight and
  // tracking over the template's utilities (the Fonts drawer, 2026-12-20; studio-fonts.test.mjs).
  const siteHeadings = (r) => r.startsWith('.studio-chrome :is(h1, h2).font-heading');
  assert.equal(rules.filter(siteHeadings).length, 1);
  for (const r of rules.filter((x) => !siteHeadings(x))) assert.equal(specificity(r), 1, `${r}: one class, as before`);
});

// A client shaped like the fixtures: one site, receptionist on.
const site = { slug: 'acme', brandName: 'Acme', brandShort: null, canonical: null, repoBuilt: true, env: {}, missingFields: [], accent: null, brandPhone: null, numberPublished: true };
const ctx = (isWebOnly) => ({ slug: 'acme', plan: 'starter', brandName: 'Acme', isEnterprise: false, repoBuilt: true, isWebOnly, sites: [site] });

test('&phase= opens that phase of the real runbook, and one the client lacks opens as before', () => {
  const nodes = flatten(buildRunbook(ctx(false)));
  assert.equal(phaseStart(nodes, new Set(), 'google-business-profile')?.step.id, 'gbp-match-site');
  assert.equal(phaseStart(nodes, new Set(), 'review-voice')?.step.id, 'checkpoint-2-acme');
  // A web-only client has no voice phases, so a link to one opens where the walk always does.
  assert.equal(phaseStart(flatten(buildRunbook(ctx(true))), new Set(), 'review-voice'), undefined);
  assert.equal(phaseStart(nodes, new Set(), 'no-such-phase'), undefined);
  assert.equal(phaseStart(nodes, new Set(), null), undefined);
});

test('&phase= skips what is already ticked in that phase, and reference steps', () => {
  // Today every phase has one step; the rule is for the phase that grows a second.
  const nodes = flatten([
    { id: 'one', title: 'One', steps: [{ id: 'a' }] },
    { id: 'two', title: 'Two', steps: [{ id: 'ref', auto: true }, { id: 'b' }, { id: 'c' }] },
  ]);
  assert.equal(phaseStart(nodes, new Set(), 'two').step.id, 'b', 'not the reference step');
  assert.equal(phaseStart(nodes, new Set(['b']), 'two').step.id, 'c');
  assert.equal(phaseStart(nodes, new Set(['b', 'c']), 'two').step.id, 'ref', 'all done: the phase from the top');
});

test('the runbook opens on the linked phase and reports moves, not where it opened', () => {
  const ow = read('src/components/onboard/OnboardWizard.tsx');
  assert.match(ow, /: phaseStart\(nodes, done, initialPhase\)\?\.step\.id \?\? null,/);
  assert.match(ow, /const reportedPhase = useRef\(openedOnRun && initialPhase \? initialPhase : active\?\.phase\.id\);/);
  assert.match(ow, /if \(!id \|\| id === reportedPhase\.current\) return;/);
  // Its progress is still the per-client /api/state record.
  const tool = read('src/components/client/OnboardTool.tsx');
  assert.match(tool, /const \{ state, loaded: stateLoaded, setStatus, toggleStep \} = useRunbookState\(\);/);
  assert.match(tool, /initialPhase=\{phase\}\s*onPhaseChange=\{onPhaseChange\}/);
});
