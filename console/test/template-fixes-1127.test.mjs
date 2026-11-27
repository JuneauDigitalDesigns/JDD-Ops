// Four template fixes found on the live trade mockups (2026-11-27), each as Xander chose it that day:
//
// 1. Page headers (Services, About, Contact) on HVAC, Plumbing and Roofing: a long title such as
//    "Every heating and cooling service, start to finish" broke over five or six lines at 1440,
//    up to 116px in a half-width column ("far too large on desktop and all the copy is stacked").
//    The title now tops out at 72px and the text column is 58% (the photo 42%). Phones unchanged.
// 2. Plumbing hero: the hard-coded "Taking calls now" badge and its live dot are removed. Every
//    Plumbing site claimed it, and it is a claim the client has to stand behind.
// 3. Lawn care: the plan picker drops "Mar to Oct" (a regional season), "Year-round" and "Cleanup",
//    and the forms pre-fill "Mowing frequency: Weekly" and "Weekly mowing", with no season and no
//    invented lot size ("quarter-acre").
// 4. The line under every lead form: on the plans with an email form (website and Starter + AI),
//    where nobody calls back automatically, the default is his line "Tell us what's going on and
//    we'll get back to you." Growth and Enterprise keep "Tell us what's going on. We'll call you
//    right back." A line written for the site still wins.
//
// The real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const PHONE_LINE = "Tell us what's going on. We'll call you right back.";
const EMAIL_LINE = "Tell us what's going on and we'll get back to you.";

function site(vertical, plan = 'growth') {
  const c = structuredClone(presetFor(vertical));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/5555555555555555', alt: 'One' }, { url: '/img/6666666666666666', alt: 'Two' }] } };
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}

// ── 1. Page headers ────────────────────────────────────────────────────────────

const LONG = 'Every heating and cooling service, start to finish';
for (const [trade, vertical] of [['Hvac', 'hvac'], ['Plumbing', 'plumbing'], ['Roofing', 'roofing']]) {
  test(`${trade}PageHeader: a long title tops out at 72px in a 58% column beside a 42% photo`, async () => {
    const h = await render(`pageHeader/${trade}PageHeader`, { content: site(vertical), data: { title: LONG, sub: 'A sub.' } });
    const h1 = h.match(/<h1 class="([^"]*)"/)[1];
    const max = Number(h1.match(/text-\[clamp\(\d+px,[\d.]+vw,(\d+)px\)\]/)?.[1]);
    assert.ok(max && max <= 72, `${trade}: the title can reach ${max}px`);
    assert.match(h, /lg:max-w-\[58%\]/, `${trade}: the text column`);
    assert.match(h, /lg:w-\[42%\]/, `${trade}: the photo`);
    assert.ok(text(h).includes(LONG));
  });
}

// ── 2. Plumbing hero badge ─────────────────────────────────────────────────────

test('the Plumbing hero claims nothing on its own: no "Taking calls now" badge, no live dot', async () => {
  const h = await render('hero/PlumbingHero', { content: site('plumbing') });
  assert.doesNotMatch(text(h), /Taking calls now/);
  assert.doesNotMatch(h, /--live/);
  assert.match(h, /<h1 /, 'the hero still renders');
});

// ── 3. Lawn picker ─────────────────────────────────────────────────────────────

test('the lawn plan picker and its forms name no season, no region and no lot size', async () => {
  const hero = await render('hero/LawnHero', { content: site('lawn-care') });
  const t = text(hero);
  for (const w of ['Mar to Oct', 'Year-round', 'Cleanup']) assert.ok(!t.includes(w), `the picker shows "${w}"`);
  for (const w of ['Weekly', 'Bi-weekly', 'One-time']) assert.ok(t.includes(w), `the picker lost "${w}"`);
  assert.match(decode(hero), />Mowing frequency: Weekly</, 'the hero form pre-fills the plan alone');
  const contact = readFileSync(path.join(CONSOLE, 'src/components/catalog/contact/LawnContact.tsx'), 'utf8');
  assert.doesNotMatch(contact, /quarter-acre/);
  assert.match(contact, /weekly: 'Weekly mowing',/);
  assert.match(contact, /biweekly: 'Bi-weekly mowing',/);
});

// ── 4. The line under the form ─────────────────────────────────────────────────

test('the form line follows the plan: get back to you on website and Starter + AI, call right back on Growth and Enterprise', async () => {
  const { formNote, FORM_NOTE_DEFAULT, FORM_NOTE_EMAIL_DEFAULT } = await import('../src/lib/formNote.ts');
  assert.equal(FORM_NOTE_DEFAULT, PHONE_LINE);
  assert.equal(FORM_NOTE_EMAIL_DEFAULT, EMAIL_LINE);
  for (const plan of ['website', 'starter']) assert.equal(formNote({ _meta: { selectedPlan: plan } }), EMAIL_LINE, plan);
  for (const plan of ['growth', 'enterprise']) assert.equal(formNote({ _meta: { selectedPlan: plan } }), PHONE_LINE, plan);
  assert.equal(formNote({}), PHONE_LINE, 'a site with no plan reads as phone, as leadModeFor does');
  assert.equal(formNote({ _meta: { selectedPlan: 'website' }, hero: { formNote: 'We reply within the hour.' } }), 'We reply within the hour.');
  const h = text(await render('finalCta/WashFinalCta', { content: site('pressure-washing', 'website') }));
  assert.ok(h.includes(EMAIL_LINE) && !h.includes(PHONE_LINE), 'a website-plan form');
});

test('the form-line helper still ships to client repos byte for byte', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/formNote.ts'));
  assert.ok(a.equals(readFileSync(path.resolve(CONSOLE, '../template/src/lib/formNote.ts'))));
});
