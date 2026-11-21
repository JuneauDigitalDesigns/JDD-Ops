// The sticky call bar reads as a call (Xander, 2026-11-20, on _e2e_test_starter: the number sat
// "pushed all the way to the right, and there's nothing else in this field that indicates what a user
// should do with that information"). His pick, option A: one full-width button, the phone icon and
// "Call <number>" (the phone menu's own words). And it steps aside while a lead form is on screen,
// so it never covers the form's button.
//
// The shared component every site mounts (template/src/lib/StickyCallBar.tsx), rendered for real
// on a 375 by 667 phone (test/helpers/real-browser.mjs): a hero (#top), a lead form further down.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { abs, buildPage, FRAME, launchChrome, removeDir } from './helpers/real-browser.mjs';

const ENTRY = `
import { createRoot } from 'react-dom/client';
import StickyCallBar from ${abs('../template/src/lib/StickyCallBar.tsx')};
createRoot(document.getElementById('root')).render(
  <div className="bg-bg">
    <section id="top" style={{ height: 700 }}>hero</section>
    <div style={{ height: 1500 }} />
    <form id="lead" style={{ height: 300 }}><button type="submit">Send</button></form>
    <div style={{ height: 1500 }} />
    <StickyCallBar phone="(689) 314-5306" phoneHref="tel:+16893145306" assurance={null} badge={null} />
  </div>,
);
`;

/** In the page: the bar, shown or not, and its button. */
const BAR = `(() => {
  const bar = document.querySelector('[role="region"][aria-label="Call us"]');
  const a = bar.querySelector('a[href^="tel:"]');
  const r = a.getBoundingClientRect();
  const shown = Math.round(bar.getBoundingClientRect().top) < innerHeight - 1;
  return { shown, width: r.width, vw: innerWidth, text: a.textContent.replace(/\s+/g, ' ').trim(), icon: !!a.querySelector('svg') };
})()`;

test('the call bar is one full-width "Call <number>" button, out of the way of the hero and the form', { timeout: 120_000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'call-bar-'));
  let browser;
  try {
    const page = await buildPage(dir, ENTRY, { name: 'callbar', fonts: ['inter'] });
    browser = await launchChrome(dir);
    const { cdp } = browser;
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 375, height: 667, deviceScaleFactor: 2, mobile: true });
    await cdp.send('Page.navigate', { url: pathToFileURL(page).href });
    await cdp.evaluate(`new Promise((r) => { const t = setInterval(() => { if (document.querySelector('[aria-label="Call us"]')) { clearInterval(t); r(true); } }, 50); })`);
    // Scroll, then wait for the bar to settle where it should be: the IntersectionObserver callback
    // and the 0.28s slide both land later on a loaded machine (the full suite runs browsers in
    // parallel), and a fixed 400ms wait failed there while passing alone. Waiting for the expected
    // state with a deadline is deterministic: a bar that never gets there still fails, on the
    // assertion below, with the state it is actually in.
    const at = async (y, expectShown) => {
      await cdp.evaluate(`window.scrollTo(0, ${y}); true`);
      await cdp.evaluate(FRAME);
      const deadline = Date.now() + 8000;
      let bar = await cdp.evaluate(BAR);
      while (bar.shown !== expectShown && Date.now() < deadline) {
        await cdp.evaluate('new Promise((r) => setTimeout(r, 50))');
        bar = await cdp.evaluate(BAR);
      }
      // Settled: past the slide, so the width below is the bar's resting width.
      await cdp.evaluate('new Promise((r) => setTimeout(r, 350))');
      return cdp.evaluate(BAR);
    };

    const hero = await at(0, false);
    assert.equal(hero.shown, false, 'the bar shows over the hero');

    const mid = await at(1100, true);
    assert.equal(mid.shown, true, 'past the hero, the bar is not shown');
    assert.equal(mid.text, 'Call (689) 314-5306');
    assert.ok(mid.icon, 'no phone icon');
    assert.ok(mid.width >= mid.vw - 40, `the button is ${Math.round(mid.width)}px of a ${mid.vw}px bar, not full width`);

    const form = await at(2050, false);
    assert.equal(form.shown, false, 'the bar covers the lead form');

    const after = await at(3000, true);
    assert.equal(after.shown, true, 'past the form, the bar does not come back');
  } finally {
    await browser?.stop();
    removeDir(dir, 'call bar test');
  }
});
