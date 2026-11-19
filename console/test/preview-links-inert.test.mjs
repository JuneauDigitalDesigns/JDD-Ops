// Links inside the Studio preview go nowhere (Xander, 2026-11-19: "The studio preview should only
// ever show the preview of the client site, and it should never be used to navigate to other
// parts of the console app.").
//
// PreviewFrame draws the site in an about:blank iframe whose <base> is the console's origin, so
// the site's own links resolved against the console: the nav's /services, the footer's /privacy,
// a CTA's #cta (the console's home page) all opened console pages inside the preview frame. What
// has to stay true:
// - every link click, middle click and form submit in a preview frame has its default cancelled,
//   whatever the href: a path, a hash, tel:, mailto:, an outside URL;
// - nothing is stopped: the Studio's handlers (hover to edit, the icon picker) and the site's
//   (a nav's menu button) still run, and clicks that aren't on a link are left alone;
// - every preview frame does this unless its host routes the links itself (the lead preview);
// - the catalog has no way to leave the page except a link, so this covers all of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { LEAVING_EVENTS, leavesPreview, makeLinksInert } from '../src/lib/previewLinks.ts';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');

/** A stand-in element: just enough DOM for closest('a[href], area[href]'). */
function el(tag, attrs = {}, parent = null) {
  const node = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attrs,
    parentElement: parent,
    closest(selector) {
      assert.equal(selector, 'a[href], area[href]');
      for (let n = this; n; n = n.parentElement) {
        if ((n.tagName === 'A' || n.tagName === 'AREA') && n.attrs.href != null) return n;
      }
      return null;
    },
  };
  return node;
}
const text = (parent) => ({ nodeType: 3, parentElement: parent });

/** A stand-in event that records what was done to it. */
function ev(type, target) {
  return {
    type,
    target,
    defaultPrevented: false,
    stopped: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.stopped = true; },
    stopImmediatePropagation() { this.stopped = true; },
  };
}

// The site's own links, taken from the catalog: nav, footer, cards, CTAs, the call bar.
const SITE_LINKS = {
  'nav logo': '/',
  'nav page': '/services',
  'nav menu item': '/services/ceramic-coating',
  'nav town': '/areas/winter-park',
  'footer page': '/privacy',
  'card': '/services/interior-detailing',
  'hero CTA': '#cta',
  'final CTA': '#contact',
  'jump link': '#questions',
  'call bar': 'tel:+14075550100',
  'email': 'mailto:hello@example.com',
  'review link': 'https://www.google.com/maps/place/?q=place_id:abc',
};

test('every link in the site is cancelled, whatever it points at', () => {
  for (const [what, href] of Object.entries(SITE_LINKS)) {
    const a = el('a', { href });
    assert.equal(leavesPreview({ type: 'click', target: a }), true, what);
    assert.equal(leavesPreview({ type: 'auxclick', target: a }), true, `${what}, middle click`);
    assert.equal(leavesPreview({ type: 'click', target: el('a', { href, target: '_blank' }) }), true, `${what} in a new tab`);
  }
  // A click lands on what's inside the link: an icon, an editable label, the bare text.
  const a = el('a', { href: '/privacy' });
  const label = el('span', { contenteditable: 'true', 'data-edit-path': 'footer.links.0.label' }, a);
  assert.equal(leavesPreview({ type: 'click', target: label }), true, 'the editable label of a footer link');
  assert.equal(leavesPreview({ type: 'click', target: el('svg', {}, el('span', {}, a)) }), true, 'an icon deep inside');
  assert.equal(leavesPreview({ type: 'click', target: text(a) }), true, 'a text node');
  assert.equal(leavesPreview({ type: 'click', target: el('area', { href: '/' }) }), true, 'an image-map area');
  // A form can leave too.
  assert.equal(leavesPreview({ type: 'submit', target: el('form') }), true, 'a form submit');
});

test("clicks that aren't on a link are left alone", () => {
  const nav = el('nav');
  assert.equal(leavesPreview({ type: 'click', target: el('button', { type: 'button', 'aria-expanded': 'false' }, nav) }), false, 'the menu chevron');
  assert.equal(leavesPreview({ type: 'click', target: el('span', { role: 'button' }) }), false, 'the icon picker');
  assert.equal(leavesPreview({ type: 'click', target: el('span', { contenteditable: 'true' }, el('h1')) }), false, 'an editable heading');
  assert.equal(leavesPreview({ type: 'click', target: el('a', {}) }), false, 'an anchor with no href goes nowhere anyway');
  assert.equal(leavesPreview({ type: 'click', target: null }), false);
  assert.equal(leavesPreview({ type: 'click', target: {} }), false, 'a target from nowhere');
});

test('the frame cancels the default and stops nothing, in the capture phase', () => {
  const listeners = [];
  const doc = {
    addEventListener: (type, fn, capture) => listeners.push({ type, fn, capture }),
    removeEventListener: (type, fn, capture) => {
      const i = listeners.findIndex((l) => l.type === type && l.fn === fn && l.capture === capture);
      if (i >= 0) listeners.splice(i, 1);
    },
  };
  const undo = makeLinksInert(doc);
  assert.deepEqual(listeners.map((l) => l.type).sort(), [...LEAVING_EVENTS].sort());
  assert.deepEqual([...LEAVING_EVENTS].sort(), ['auxclick', 'click', 'submit']);
  assert.ok(listeners.every((l) => l.capture === true), 'capture: before anything inside sees it');

  const fire = (type, target) => {
    const e = ev(type, target);
    for (const l of listeners.filter((x) => x.type === type)) l.fn(e);
    return e;
  };
  const link = fire('click', el('a', { href: '#cta' }));
  assert.equal(link.defaultPrevented, true);
  assert.equal(link.stopped, false, "the site's and the Studio's handlers still run");
  const chevron = fire('click', el('button', { type: 'button' }));
  assert.equal(chevron.defaultPrevented, false);
  assert.equal(chevron.stopped, false);
  assert.equal(fire('submit', el('form')).defaultPrevented, true);

  undo();
  assert.equal(listeners.length, 0, 'unmounting the frame takes them all off');
});

test('every preview frame makes its links inert, unless its host routes them', () => {
  const frame = read('src/app/c/[slug]/build/PreviewFrame.tsx');
  assert.match(frame, /import \{ makeLinksInert \} from '@\/lib\/previewLinks';/);
  assert.match(frame, /inertLinks = true,/, 'on unless a host says otherwise');
  assert.match(frame, /if \(!mountEl \|\| !inertLinks\) return;\s*return makeLinksInert\(mountEl\.ownerDocument\);/);

  // Every <PreviewFrame> in the console, and which of them turn it off.
  const optedOut = [];
  let frames = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!/\.tsx?$/.test(name)) continue;
      const src = readFileSync(p, 'utf8');
      const uses = src.match(/<PreviewFrame\b[^>]*>/g) ?? [];
      frames += uses.length;
      if (uses.some((u) => /inertLinks=\{false\}/.test(u))) optedOut.push(path.relative(CONSOLE, p).replace(/\\/g, '/'));
    }
  };
  walk(path.join(CONSOLE, 'src'));
  assert.ok(frames >= 4, 'the Studio pages, page thumbnails, colour thumbnails and the lead preview');
  assert.deepEqual(optedOut, ['src/components/leads/preview/LeadSitePreview.tsx']);

  // The one that opts out catches every link in the site itself and cancels it.
  const lead = read('src/components/leads/preview/LeadSitePreview.tsx');
  assert.match(lead, /onClickCapture=\{onClickCapture\}/);
  assert.match(lead, /onSubmitCapture=\{\(e\) => e\.preventDefault\(\)\}/);
  assert.match(lead, /const a = \(e\.target as HTMLElement\)\.closest\('a'\);\s*if \(!a\) return;\s*const href = a\.getAttribute\('href'\) \?\? '';\s*e\.preventDefault\(\);/);
});

test('the site has no way to leave the page except a link or a form', () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(name)) files.push(p);
    }
  };
  walk(path.join(CONSOLE, 'src/components/catalog'));
  files.push(path.join(CONSOLE, '../template/src/lib/StickyCallBar.tsx'));
  assert.ok(files.length > 40);
  const escapes = /window\.location|location\.(href|assign|replace)|window\.open\(|router\.push|useRouter|from 'next\/link'|<form[^>]*\baction=/;
  const found = files.filter((f) => escapes.test(readFileSync(f, 'utf8'))).map((f) => path.relative(CONSOLE, f));
  assert.deepEqual(found, [], 'navigation that a cancelled click would not stop');

  // And the links named above are plain anchors in the real sources.
  const nav = read('src/components/catalog/nav/DetailNav.tsx');
  assert.match(nav, /<a\s+href=\{item\.href\}|<a\s*\n\s*[^>]*href=\{item\.href\}/);
  const footer = read('src/components/catalog/footer/DetailFooter.tsx');
  assert.match(footer, /<a key=\{l\.href \+ li\} href=\{l\.href\}[^>]*><E p=\{l\.path\}>/);
  assert.match(footer, /<a href=\{`mailto:\$\{brand\.email\}`\}/);
  assert.match(read('src/components/catalog/hero/HeroSplit.tsx'), /href="#cta"/);
  assert.match(read('../template/src/lib/StickyCallBar.tsx'), /href=\{phoneHref\}/);
});
