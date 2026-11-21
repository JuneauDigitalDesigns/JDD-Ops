// The real-browser harness the nav tests share: the real components bundled from their source
// (esbuild, the console's tsconfig paths), styled by the console's own Tailwind config, set in the
// vendored fonts, and rendered by React in headless Chrome, driven over the DevTools protocol with
// Node's own WebSocket (no browser library is installed).
//
// Used by nav-groups-never-overlap.test.mjs (layout) and phone-menu-scroll.test.mjs (scrolling).
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';

export const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FONTS = path.resolve(CONSOLE, '../template/src/lib/fonts');

export function chromePath() {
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

/** An absolute import specifier for a console source file, for an entry written as text. */
export const abs = (rel) => JSON.stringify(path.join(CONSOLE, rel).replace(/\\/g, '/'));

/**
 * Bundle `entrySource` (TSX, written beside the console so its tsconfig paths resolve), compile its
 * Tailwind, and write a page into `dir`. Returns the page's path.
 */
export async function buildPage(dir, entrySource, { name = 'page', fonts = ['oswald', 'inter', 'bricolage-grotesque'], css = '' } = {}) {
  const entry = path.join(CONSOLE, `.${name}-entry-${process.pid}.tsx`);
  writeFileSync(entry, entrySource);
  let js;
  try {
    const built = await esbuild.build({
      entryPoints: [entry], bundle: true, write: false, format: 'iife', platform: 'browser',
      jsx: 'automatic', tsconfig: path.join(CONSOLE, 'tsconfig.json'), logLevel: 'silent',
      define: { 'process.env.NODE_ENV': '"production"' },
      // A template file (@template/...) resolves its packages from the console's node_modules: CI
      // installs no template/node_modules, and locally one React for the whole page, not two.
      alias: Object.fromEntries(['react', 'react-dom', '@phosphor-icons/react'].map((p) => [p, path.join(CONSOLE, 'node_modules', p)])),
    });
    js = built.outputFiles[0].text;
  } finally {
    rmSync(entry, { force: true });
  }
  // In a child process whose NODE_PATH is the console's node_modules: the config loads
  // template/src/styles/rhythm.plugin.ts, which needs `tailwindcss/plugin`, and CI installs no
  // template/node_modules (the #204 gap). The console's own tailwindcss is the one it is built for.
  const jsFile = path.join(dir, `${name}.js`);
  const cssFile = path.join(dir, `${name}.css`);
  writeFileSync(jsFile, js);
  execFileSync(process.execPath, ['--import', 'tsx', path.join(CONSOLE, 'test/helpers/tailwind-css.mjs'), CONSOLE, jsFile, cssFile], {
    cwd: CONSOLE,
    env: { ...process.env, NODE_PATH: [path.join(CONSOLE, 'node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const faces = fonts.map((f) =>
    `@font-face{font-family:'jdd-${f}';src:url(${JSON.stringify(pathToFileURL(path.join(FONTS, `${f}.woff2`)).href)}) format('woff2');font-weight:100 900;}`).join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${faces}\n:root{--font-oswald:'jdd-oswald';--font-inter:'jdd-inter';--font-bricolage:'jdd-bricolage-grotesque';}\n${readFileSync(cssFile, 'utf8')}\n${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
  const page = path.join(dir, `${name}.html`);
  writeFileSync(page, html);
  return page;
}

/** A tiny DevTools protocol client over Node's WebSocket. */
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => { pending.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return { send, evaluate, close: () => ws.close() };
}

/**
 * Ask a child process to exit and wait until it has.
 *
 * A process can be on its way out when this is called: its exitCode is still null, but Windows
 * answers kill() on an exiting process with EPERM, and a gone one is ESRCH. Either means it is
 * stopping or stopped, not an error (call-bar.test.mjs failed with `kill EPERM` under full-suite
 * load, every assertion passed). Then wait for its exit, which may already have been reported, for
 * at most `grace` ms. Any other kill error is still thrown. test/real-browser-stop.test.mjs.
 */
export async function stopProcess(proc, { grace = 5_000 } = {}) {
  if (proc.exitCode !== null || proc.signalCode !== null) return;
  const exited = new Promise((r) => proc.once('exit', r));
  const kill = (signal) => {
    try {
      proc.kill(signal);
      return true;
    } catch (e) {
      if (e?.code === 'EPERM' || e?.code === 'ESRCH') return false;
      throw e;
    }
  };
  if (!kill()) {
    await Promise.race([exited, new Promise((r) => setTimeout(r, grace))]);
    return;
  }
  const timer = setTimeout(() => kill('SIGKILL'), 5_000);
  await exited;
  clearTimeout(timer);
}

/** Headless Chrome on a port it picks, with its profile in `dir`. `stop` waits for it to exit. */
export async function launchChrome(dir) {
  const chrome = chromePath();
  if (!chrome) throw new Error("no Chrome to measure with: set CHROME_PATH (GitHub's ubuntu runners have /usr/bin/google-chrome)");
  const proc = spawn(chrome, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'profile')}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const stop = () => stopProcess(proc);
  try {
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
    return { cdp, stop: async () => { cdp.close(); await stop(); } };
  } catch (e) {
    await stop();
    throw e;
  }
}

/** Remove a temp folder after Chrome has exited; best effort (CI once raced it: ENOTEMPTY). */
export function removeDir(dir, label) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.warn(`${label}: left ${dir} behind (${e.code ?? e.message})`);
  }
}

/** Two frames and a beat: long enough for a layout, an observer and a re-render to land. */
export const FRAME = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))))';
