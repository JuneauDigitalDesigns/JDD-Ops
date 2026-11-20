// A phone menu scrolls itself and never the page (Xander, 2026-11-20, on _e2e_test_starter: the menu
// "gets stuck on mobile. If you keep scrolling at some point, it starts to scroll the page and not
// the nav bar menu"). Fixed in the shared menu code (lib/disclosure.ts: useDisclosure lockScroll,
// usePageScrollLock), so every nav's phone menu behaves the same.
//
// Measured, not asserted from source: each nav with a phone menu is rendered for real (the shared
// harness, test/helpers/real-browser.mjs) on a 375 by 667 touch phone, over a page tall enough to
// scroll, with a long menu (six services, six towns). Then, with real finger drags (touch events):
//   - the open menu ends on screen, so its last link can be reached;
//   - a swipe inside it scrolls the menu to its end and the page not at all, and a second swipe
//     past the end hands nothing to the page (no scroll chaining);
//   - a swipe on the nav bar above it moves nothing;
//   - closed again, the page scrolls as before;
//   - every link in the menu is at least 44px tall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { abs, buildPage, FRAME, launchChrome, removeDir } from './helpers/real-browser.mjs';

const NAVS = ['DetailNav', 'HvacNav', 'RoofingNav', 'LawnNav', 'PlumbingNav', 'WashNav', 'NavMinimal'];
const VERTICAL = { DetailNav: 'car-detailing', HvacNav: 'hvac', RoofingNav: 'roofing', LawnNav: 'lawn-care', PlumbingNav: 'plumbing', WashNav: 'pressure-washing', NavMinimal: 'hvac' };

const ENTRY = `
import { createRoot } from 'react-dom/client';
import { presetFor } from ${abs('src/lib/verticals.ts')};
import { paletteVars, typographyVars } from ${abs('src/lib/palette.ts')};
import { serviceRefs } from ${abs('src/lib/serviceLinks.ts')};
${NAVS.map((n) => `import ${n} from ${abs(`src/components/catalog/nav/${n}.tsx`)};`).join('\n')}
const NAVS = { ${NAVS.join(', ')} };
const VERTICAL = ${JSON.stringify(VERTICAL)};
const name = new URLSearchParams(location.search).get('nav');
const c = structuredClone(presetFor(VERTICAL[name]));
c._meta = { ...c._meta, selectedPlan: 'starter' };
c.brand = { ...c.brand, name: 'Autobridge Car Detailing' };
c.nav = [{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }, { label: 'Areas', href: '/areas' }];
const towns = ['Winter Park', 'Maitland', 'Oviedo', 'Winter Garden', 'Apopka', 'Sanford'];
c.extensions = { ...c.extensions, serviceArea: ['Orlando', ...towns] };
c.areaPages = towns.map((t) => ({ town: t, slug: t.toLowerCase().replace(/ /g, '-'), spokes: [] }));
c.servicePages = serviceRefs(c).slice(0, 6).map((s) => s.slug);
const Nav = NAVS[name];
createRoot(document.getElementById('root')).render(
  <div style={{ ...paletteVars(c.brand), ...typographyVars(c.brand) }} className="bg-bg">
    <Nav content={c} />
    <main style={{ height: 4000 }} />
  </div>,
);
`;

/** In the page: the open phone menu, its numbers, and the page's. */
const STATE = `(() => {
  const btn = document.querySelector('button[aria-label="Close menu"]');
  const id = btn?.getAttribute('aria-controls');
  const panel = (id && document.getElementById(id)) || document.querySelector('nav[aria-label="Mobile navigation"]');
  if (!panel) return null;
  const r = panel.getBoundingClientRect();
  return {
    top: r.top, bottom: r.bottom, vh: innerHeight, centre: [Math.round(r.left + r.width / 2), Math.round(r.top + Math.min(r.height, innerHeight - r.top) / 2)],
    scrollTop: panel.scrollTop, maxScroll: panel.scrollHeight - panel.clientHeight, pageY: window.scrollY,
    smallest: Math.min(...[...panel.querySelectorAll('a')].filter((a) => a.getClientRects().length).map((a) => a.getBoundingClientRect().height)),
  };
})()`;

test('every phone menu scrolls itself to its end and never the page underneath', { timeout: 240_000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'phone-menu-'));
  let browser;
  try {
    const page = await buildPage(dir, ENTRY, { name: 'menu', fonts: ['oswald', 'inter'] });
    browser = await launchChrome(dir);
    const { cdp } = browser;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    // A finger drag: down, twelve moves, up, then time for the fling to settle. Real touch events,
    // because headless Chrome's synthesized touch gestures don't scroll anything at all.
    const swipe = async (x, y, dy) => {
      const ys = Math.max(10, Math.min(657, y));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: ys }] });
      for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: Math.max(5, Math.min(662, ys + (dy * i) / 12)) }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await new Promise((r) => setTimeout(r, 700));
    };
    const problems = [];
    for (const nav of NAVS) {
      await cdp.send('Page.navigate', { url: `${pathToFileURL(page).href}?nav=${nav}` });
      await cdp.evaluate(`new Promise((r) => { const t = setInterval(() => { if (document.querySelector('button[aria-label="Open menu"]')) { clearInterval(t); r(true); } }, 50); })`);
      await cdp.evaluate(`document.fonts.ready.then(() => true)`);
      await cdp.evaluate(`window.scrollTo(0, 0); document.querySelector('button[aria-label="Open menu"]').click(); true`);
      await cdp.evaluate(FRAME);
      await cdp.evaluate(FRAME);
      const open = await cdp.evaluate(STATE);
      if (!open) { problems.push(`${nav}: no open phone menu`); continue; }
      if (open.bottom > open.vh + 1 && open.maxScroll <= 0) problems.push(`${nav}: the menu runs ${Math.round(open.bottom - open.vh)}px past the screen and can't scroll`);
      if (open.bottom > open.vh + 1) problems.push(`${nav}: the menu ends ${Math.round(open.bottom - open.vh)}px below the screen, its last links out of reach`);
      if (open.smallest < 44) problems.push(`${nav}: a menu link is ${Math.round(open.smallest)}px tall, under 44`);

      // A long swipe up inside the menu, then another past its end.
      await swipe(open.centre[0], open.centre[1] + 150, -500);
      await cdp.evaluate(FRAME);
      await swipe(open.centre[0], open.centre[1] + 150, -500);
      await cdp.evaluate(FRAME);
      const after = await cdp.evaluate(STATE);
      if (after.maxScroll > 0 && after.scrollTop < after.maxScroll - 2) problems.push(`${nav}: the menu didn't scroll to its end (${Math.round(after.scrollTop)} of ${Math.round(after.maxScroll)})`);
      if (after.pageY !== 0) problems.push(`${nav}: swiping the menu scrolled the page by ${Math.round(after.pageY)}px`);

      // A swipe on the nav bar itself.
      await swipe(60, 40, -30);
      await cdp.evaluate(FRAME);
      const bar = await cdp.evaluate('window.scrollY');
      if (bar !== 0) problems.push(`${nav}: with the menu open, swiping the bar scrolled the page by ${Math.round(bar)}px`);

      // Closed, the page scrolls again.
      await cdp.evaluate(`document.querySelector('button[aria-label="Close menu"]').click(); true`);
      await cdp.evaluate(FRAME);
      await swipe(180, 500, -300);
      await cdp.evaluate(FRAME);
      if ((await cdp.evaluate('window.scrollY')) === 0) problems.push(`${nav}: closed, the page no longer scrolls (the lock wasn't released)`);
    }
    assert.deepEqual(problems, [], `\n${problems.join('\n')}`);
  } finally {
    await browser?.stop();
    removeDir(dir, 'phone menu test');
  }
});
