// No two groups of a nav bar ever overlap (Xander, 2026-11-19, on _e2e_test_starter in the Studio:
// "the business name is now overlapping the home link ... we need to allow the navbar to grow as
// content is added to it ... each individual section inside the navbar should also have its own
// padding and spacing, so as to make sure that everything sits in the navbar correctly").
//
// A nav's bar holds three groups: brand (mark and name), links, actions (phone and CTA). This test
// measures them in a real browser, because overlap is layout and nothing short of layout can see
// it. Every nav is built from its real source (esbuild, the console's tsconfig paths), styled by the
// console's real Tailwind config, set in the vendored Oswald and Inter the car detailing pairing
// uses, and rendered by React in headless Chrome, driven over the DevTools protocol (no browser
// library is installed; Node's own WebSocket talks to it).
//
// The content is _e2e_test_starter's shape: "Autobridge Car Detailing" with its tagline, five links
// (Services and Areas with their menus), with Autobridge's 2.4 to 1 monogram and without one, in the
// detailing preset's condensed Oswald and in the wide Bricolage Grotesque the starter really uses
// (the overlap he saw: the name 53px into "Home", in Bricolage at 22px). Widths
// sweep 360px to 1600px, through the Studio's own frame widths (its canvas is the window less its
// rail, measured 996 to 1292px; the overlap Xander saw was at 1292px).
//
// For each width and nav: every visible group's EXTENT (its box, widened by any of its text spilling
// out of it; text only a screen reader reads takes no room) stays inside the window, and the next group on the same row starts at
// least MIN_GAP px after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTS = path.resolve(CONSOLE, '../template/src/lib/fonts');
const NAVS = ['HvacNav', 'RoofingNav', 'LawnNav', 'PlumbingNav', 'DetailNav', 'WashNav', 'NavMinimal', 'NavEmergencyBar'];
const MIN_GAP = 8;
const WIDTHS = [
  360, 375, 414, 640, 768, 900, 996, 1023,
  ...Array.from({ length: 73 }, (_, i) => 1024 + i * 8), // 1024 to 1600
  1292, 1338, 1412, 1508,
];

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  return candidates.find((p) => p && existsSync(p));
}

const ENTRY = (abs) => `
import { createRoot } from 'react-dom/client';
import { CONTENT as DETAIL } from ${abs('src/data/verticals/car-detailing.ts')};
import { paletteVars, typographyVars } from ${abs('src/lib/palette.ts')};
import { serviceRefs } from ${abs('src/lib/serviceLinks.ts')};
${NAVS.map((n) => `import ${n} from ${abs(`src/components/catalog/nav/${n}.tsx`)};`).join('\n')}

const NAVS = { ${NAVS.join(', ')} };
// Autobridge's monogram is 2.4 to 1.
const MONO = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="100" viewBox="0 0 240 100"><rect width="240" height="100" fill="#e87722"/></svg>');

const BRICOLAGE = 'var(--font-bricolage), system-ui, sans-serif';
function site(mono, heading) {
  const c = structuredClone(DETAIL);
  if (heading) c.brand.typography = { ...c.brand.typography, fontHeading: heading };
  c.brand = { ...c.brand, name: 'Autobridge Car Detailing', short: 'Autobridge', long: 'Autobridge Car Detailing LLC', tagline: 'Hand-finished detailing in Orlando.' };
  c.nav = [
    { label: 'Home', href: '/' },
    { label: 'Services', href: '/services' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'Areas', href: '/areas' },
  ];
  c.extensions = { ...c.extensions, serviceArea: ['Orlando', 'Winter Park', 'Maitland', 'Oviedo'] };
  c.areaPages = [
    { town: 'Winter Park', slug: 'winter-park', spokes: [] },
    { town: 'Maitland', slug: 'maitland', spokes: [] },
    { town: 'Oviedo', slug: 'oviedo', spokes: [] },
  ];
  c.servicePages = serviceRefs(c).slice(0, 3).map((s) => s.slug);
  c.images = { ...c.images, footer: {}, ...(mono ? { nav: { logoImage: MONO } } : {}) };
  delete c.announcement;
  return c;
}

const base = site(false);
const cases = Object.entries(NAVS).flatMap(([name, Nav]) => [
  [name + ':oswald:mono', Nav, site(true)], [name + ':oswald:none', Nav, site(false)],
  [name + ':bricolage:mono', Nav, site(true, BRICOLAGE)], [name + ':bricolage:none', Nav, site(false, BRICOLAGE)],
]);
function Page() {
  return (
    <div style={paletteVars(base.brand)} className="bg-bg">
      {cases.map(([id, Nav, c]) => (
        <section key={id} data-case={id} style={{ marginBottom: 40, ...typographyVars(c.brand) }}>
          <Nav content={c} />
        </section>
      ))}
    </div>
  );
}
createRoot(document.getElementById('root')).render(<Page />);
`;

/** In the page: every overlap, gap shortfall or group outside the window, as one line each. */
const MEASURE = (minGap) => `(() => {
  const out = [];
  const vw = document.documentElement.clientWidth;
  const visible = (el) => el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;
  for (const wrap of document.querySelectorAll('[data-case]')) {
    // The bar: from the nav's outer element, down through single visible children.
    let bar = wrap.firstElementChild;
    for (;;) {
      const kids = [...bar.children].filter(visible);
      if (kids.length !== 1) break;
      bar = kids[0];
    }
    const groups = [...bar.children].filter(visible).map((g) => {
      // The group's box, widened by any text that spills out of it. Text a screen reader alone
      // reads (sr-only: clipped to 1px) takes no room on screen, so it is not counted.
      const b = g.getBoundingClientRect();
      let left = b.left, right = b.right;
      const walk = document.createTreeWalker(g, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) {
        if (!t.textContent.trim() || t.parentElement.closest('.sr-only')) continue;
        const r = document.createRange();
        r.selectNodeContents(t);
        for (const x of r.getClientRects()) { if (x.width) { left = Math.min(left, x.left); right = Math.max(right, x.right); } }
      }
      const label = g.getAttribute('data-nav-group') || (g.tagName.toLowerCase() + ':' + (g.textContent || '').trim().slice(0, 18));
      return { label, left, right, top: b.top, bottom: b.bottom };
    }).sort((a, b) => a.left - b.left);
    const nav = wrap.firstElementChild;
    const why = ' [fit "' + (nav.dataset.fit ?? 'none') + '", bar ' + bar.scrollWidth + '/' + bar.clientWidth + ']';
    for (const g of groups) {
      if (g.left < -0.5 || g.right > vw + 0.5) out.push(wrap.dataset.case + ': ' + g.label + ' runs outside the window (' + Math.round(g.left) + ' to ' + Math.round(g.right) + ')' + why);
    }
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const a = groups[i], b = groups[j];
        const sameRow = a.top < b.bottom - 1 && b.top < a.bottom - 1;
        if (!sameRow) continue;
        const gap = b.left - a.right;
        if (gap < ${minGap}) out.push(wrap.dataset.case + ': ' + a.label + ' and ' + b.label + (gap < 0 ? ' overlap by ' + Math.round(-gap) : ' are only ' + Math.round(gap) + 'px apart') + why);
      }
    }
  }
  return out;
})()`;

/** A tiny DevTools protocol client over Node's WebSocket. */
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    } else if (msg.method) events.push(msg);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, evaluate, events, close: () => ws.close() };
}

test('no two groups of any nav bar overlap or touch, at any width from a phone to 1600px, with a long name, with and without a monogram, narrow and wide fonts', { timeout: 240_000 }, async () => {
  const chrome = chromePath();
  assert.ok(chrome, 'no Chrome to measure with: set CHROME_PATH (GitHub\'s ubuntu runners have /usr/bin/google-chrome)');
  const dir = mkdtempSync(path.join(tmpdir(), 'nav-overlap-'));
  let proc;
  try {
    // The page: the real navs, bundled.
    const abs = (rel) => JSON.stringify(path.join(CONSOLE, rel).replace(/\\/g, '/'));
    const entry = path.join(CONSOLE, `.nav-overlap-entry-${process.pid}.tsx`);
    writeFileSync(entry, ENTRY(abs));
    let js;
    try {
      const built = await esbuild.build({
        entryPoints: [entry], bundle: true, write: false, format: 'iife', platform: 'browser',
        jsx: 'automatic', tsconfig: path.join(CONSOLE, 'tsconfig.json'), logLevel: 'silent',
        define: { 'process.env.NODE_ENV': '"production"' },
      });
      js = built.outputFiles[0].text;
    } finally {
      rmSync(entry, { force: true });
    }
    // Its styles: the console's Tailwind config, over exactly these components. In a child process
    // whose NODE_PATH is the console's node_modules: the config loads template/src/styles/
    // rhythm.plugin.ts, which needs `tailwindcss/plugin`, and CI installs no template/node_modules
    // (the #204 gap). The console's own tailwindcss is the one this config is built for.
    const jsFile = path.join(dir, 'navs.js');
    const cssFile = path.join(dir, 'navs.css');
    writeFileSync(jsFile, js);
    execFileSync(process.execPath, ['--import', 'tsx', path.join(CONSOLE, 'test/helpers/tailwind-css.mjs'), CONSOLE, jsFile, cssFile], {
      cwd: CONSOLE,
      env: { ...process.env, NODE_PATH: [path.join(CONSOLE, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const tw = { css: readFileSync(cssFile, 'utf8') };
    const fonts = ['oswald', 'inter', 'bricolage-grotesque'].map((f) =>
      `@font-face{font-family:'jdd-${f}';src:url(${JSON.stringify(pathToFileURL(path.join(FONTS, `${f}.woff2`)).href)}) format('woff2');font-weight:100 900;}`).join('\n');
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${fonts}\n:root{--font-oswald:'jdd-oswald';--font-inter:'jdd-inter';--font-bricolage:'jdd-bricolage-grotesque';}\n${tw.css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
    const page = path.join(dir, 'navs.html');
    writeFileSync(page, html);

    // Chrome, headless, on a port it picks.
    proc = spawn(chrome, [
      '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'profile')}`,
      '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
      '--allow-file-access-from-files', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    const browserWs = await new Promise((res, rej) => {
      let err = '';
      const t = setTimeout(() => rej(new Error(`Chrome did not start: ${err.slice(0, 400)}`)), 30_000);
      proc.stderr.on('data', (d) => {
        err += d;
        const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) { clearTimeout(t); res(m[1]); }
      });
    });
    const port = new URL(browserWs).port;
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const cdp = await connect(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
    const frame = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))';

    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: pathToFileURL(page).href });
    await cdp.evaluate(`new Promise((r) => { const t = setInterval(() => { if (document.querySelectorAll('[data-case] nav, [data-case] header').length >= ${NAVS.length * 4}) { clearInterval(t); r(true); } }, 50); })`);
    const fontsOk = await cdp.evaluate(`document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))`);
    for (const f of ['jdd-oswald', 'jdd-bricolage-grotesque']) assert.ok(fontsOk.some((x) => x.includes(f)), `${f} did not load: ${fontsOk}`);

    const problems = [];
    for (const w of WIDTHS) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 768 });
      await cdp.evaluate(frame);
      await cdp.evaluate(frame);
      for (const p of await cdp.evaluate(MEASURE(MIN_GAP))) problems.push(`${w}px ${p}`);
    }
    cdp.close();
    assert.deepEqual(problems, [], `${problems.length} overlaps:\n${problems.slice(0, 40).join('\n')}`);
  } finally {
    // Chrome keeps writing its profile until it has exited, so wait for that before removing it
    // (CI once failed here: "ENOTEMPTY ... profile/Default"). Clean-up is best effort: the temp
    // folder is the OS's to reclaim, and a race in it is no failure of the navs.
    await stopChrome(proc);
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (e) {
      console.warn(`nav overlap test: left ${dir} behind (${e.code ?? e.message})`);
    }
  }
});

/** Ask Chrome to quit and wait for it to exit; force it after 5s. Resolves once it is gone. */
async function stopChrome(proc) {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const exited = new Promise((r) => proc.once('exit', r));
  proc.kill();
  const timer = setTimeout(() => proc.kill('SIGKILL'), 5_000);
  await exited;
  clearTimeout(timer);
}

test('every nav that can collapse uses the shared fit, and its copies match', () => {
  const lib = readFileSync(path.join(CONSOLE, 'src/lib/navFit.ts'));
  assert.ok(lib.equals(readFileSync(path.resolve(CONSOLE, '../template/src/lib/navFit.ts'))), 'console/src/lib/navFit.ts and template/src/lib/navFit.ts differ');
  // NavEmergencyBar wraps its groups onto a second row instead, so it never needs to collapse.
  for (const n of NAVS.filter((x) => x !== 'NavEmergencyBar')) {
    const src = readFileSync(path.join(CONSOLE, `src/components/catalog/nav/${n}.tsx`), 'utf8');
    assert.match(src, /useNavFit/, `${n} does not use the shared fit`);
    assert.match(src, /sharedDeps: \[[^\]]*'@\/lib\/navFit'/, `${n}: the export does not carry navFit`);
    for (const g of ['brand', 'links', 'actions']) assert.match(src, new RegExp(`data-nav-group="${g}"`), `${n}: no ${g} group`);
  }
});
