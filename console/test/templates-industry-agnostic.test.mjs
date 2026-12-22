// Every template works for every industry (Xander, 2026-12-16: "I want to make all templates industry
// agnostic ... Behind the scenes, all the features of, say, a full growth plan client works on every
// template"). HVAC is the industry held here for now: one fully filled HVAC client, on the Growth
// plan and on Pro, is rendered through every page of every template (home, services, about, contact,
// a service page and a town page, built the way the export builds them), and each must:
//
// - render every section without throwing;
// - carry its forms in the plan's mode: the AI-call consent box on Growth and none on Pro, the
//   contact form's message box, and a service page's form opening with "Service: {service}";
// - show every HVAC fact the client gave somewhere on the site;
// - say nothing of another trade (roofs, lawns, cars, drains ...);
// - link the privacy page, the service pages and the town pages.
//
// Found when it was first run (2026-12-19): Full frame showed neither of the client's reassurance
// lists ("Same-day service" ...) on any page. Every template builds and exports for this client too;
// that was checked once through the real export route, which needs a dev server and is not run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEMPLATES, syncServicePages, syncAreaPages } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { presetFor } from '../src/lib/verticals.ts';
import { navLinksFor } from '../src/lib/pages.ts';
import { serviceSlugs } from '../src/lib/serviceLinks.ts';

globalThis.React = React;
const img = (n) => ({ url: `/img/${String(n).repeat(16)}`, alt: `Photo ${n}` });

function hvacClient(plan) {
  const c = structuredClone(presetFor('hvac'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan, industry: 'hvac' };
  c.brand.license = 'CAC1234567';
  c.images = { ...c.images, hero: { slides: [img(1), img(2), img(3)] }, about: { feature: '/img/4444444444444444' } };
  c.services.items = c.services.items.map((s, i) => ({ ...s, slug: `svc-${i}`, image: img((i % 3) + 1) }));
  Object.assign(c.services.items[0], {
    priceFrom: '$89', detail: 'We find the fault before we quote the repair.', priceFactors: ['The part that failed'],
    included: ['A full safety check', 'Filter change', 'Carbon monoxide test'], typicalJobs: ['No heat on a cold morning', 'Short cycling'],
    typicalVisit: ['We test the system.'], areas: ['Oviedo'], brands: ['Trane'],
    page: { intro: 'Gas and electric furnaces, repaired or replaced.', expect: ['Most no heat calls are one failed part.'], faq: [{ q: 'Do you repair every brand?', a: 'Yes, every major brand.' }] },
  });
  Object.assign(c.services.items[1], {
    priceFrom: '$149', detail: 'We size the system to your rooms before we quote.', priceFactors: ['The size of the home'],
    included: ['A load calculation', 'Removal of the old unit', 'Permit and inspection'], typicalJobs: ['AC blowing warm air', 'Ice on the lines'],
    typicalVisit: ['We measure the house.'], areas: ['Winter Park', 'Maitland'], brands: ['Carrier'],
    page: { intro: 'Central air, mini splits and heat pumps.', expect: ['A new system only cools as well as it was sized.'], faq: [{ q: 'How long does an install take?', a: 'Most installs take a day.' }] },
  });
  c.servicePages = serviceSlugs(c);
  c.extensions = {
    ...c.extensions,
    serviceArea: ['Winter Park', 'Maitland', 'Oviedo'],
    reviewBadge: { rating: 4.8, count: 212, url: 'https://g.page/r/abc' },
    profiles: [{ kind: 'google', url: 'https://g.page/r/abc' }],
    ownerName: 'Pat Rivera', brandsCarried: ['Carrier', 'Trane'],
    hours: { 'Mon–Fri': '7am – 6pm', Sat: '8am – 2pm' },
    insured: true,
    responseTime: 'Within 2 hours', offerBadge: '$50 off your first repair', serviceRadiusMiles: '25',
    townNotes: [{ town: 'Maitland', text: 'Maitland asks for a permit for a new condenser.', sourceUrl: 'https://example.org/permits' }],
  };
  c.about = { ...c.about, seasons: [{ key: 'spring', label: 'Spring', body: 'AC tune-ups' }, { key: 'fall', label: 'Fall', body: 'heating tune-ups' }] };
  c.testimonials.items = [
    { q: 'They came the same afternoon and had the AC running.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: 'svc-1', source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'On time and the price was the price.', a: 'Lee R.', r: '', stars: 4, town: 'Oviedo', service: 'svc-1', source: 'yelp', date: '2026-01' },
    { q: 'Clean, quick and friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Winter Park' },
  ];
  c.work = { ...c.work, hidden: false, projects: [
    { t: '', loc: '', yr: null, scope: '', size: '', caption: 'New condenser and line set', image: img(1), before: img(2), town: 'Maitland', service: 'svc-1' },
    { t: '', loc: '', yr: null, scope: '', size: '', caption: 'Furnace replaced', image: img(2), town: 'Oviedo' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: ['svc-1'] }];
  c.areaCopy = { maitland: { intro: 'We keep Maitland homes comfortable all year.' } };
  return c;
}

const mods = new Map();
async function component(categoryId, name) {
  const key = `${categoryId}/${name}`;
  if (!mods.has(key)) {
    const m = await import(`../src/components/catalog/${categoryId}/${name}.tsx`);
    mods.set(key, m.default?.default ?? m.default);
  }
  return mods.get(key);
}
async function renderAll(refs, content, extra = () => ({})) {
  const out = [];
  for (const r of refs) {
    const C = await component(r.categoryId, r.name);
    try {
      out.push(renderToStaticMarkup(React.createElement(C, { content, ...extra(r) })));
    } catch (e) {
      assert.fail(`${r.categoryId}/${r.name} threw: ${e.message.split('\n')[0]}`);
    }
  }
  return out.join('');
}
const text = (h) => h.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');

/** One template's whole site for this client, built as the export builds it. */
async function site(t, plan) {
  const c = hvacClient(plan);
  let comp = syncServicePages(t.build(), c.services.items.slice(0, 2).map((s) => ({ slug: s.slug, label: s.t })));
  comp = syncAreaPages(comp, [{ town: 'Maitland', slug: 'maitland' }], []);
  c.nav = navLinksFor(comp);
  const page = (route) => comp.pages.find((p) => p.route === route);
  const header = (route) => (r) => (r.categoryId === 'pageHeader' ? { data: c.subpages?.[route]?.header ?? { title: page(route)?.label ?? route } } : {});
  const out = { c };
  for (const route of ['', 'services', 'about', 'contact']) out[route || 'home'] = await renderAll(page(route)?.sections ?? [], c, header(route));
  out.service = await renderAll(page('services/svc-1').sections, c, () => ({ serviceSlug: 'svc-1' }));
  out.town = await renderAll(page('areas/maitland').sections, c, () => ({ townSlug: 'maitland' }));
  out.nav = await renderAll([comp.chrome.nav], c, () => ({ currentPath: '/' }));
  out.footer = await renderAll([comp.chrome.footer], c);
  out.all = ['nav', 'home', 'services', 'about', 'contact', 'service', 'town', 'footer'].map((k) => out[k]).join('');
  return out;
}

const forms = (h) => (h.match(/<form/g) ?? []).length;
const consentBoxes = (h) => (h.match(/name="callConsent"/g) ?? []).length;

test('there are templates to check', () => assert.ok(TEMPLATES.length >= 11));

for (const t of TEMPLATES) {
  test(`${t.name} (${t.id}): an HVAC Growth client gets its forms with the AI-call consent, its message box and the service page's opening line`, async () => {
    const s = await site(t, 'growth');
    for (const k of ['home', 'service', 'town', 'contact']) {
      assert.ok(forms(s[k]) >= 1, `${k}: has a form`);
      assert.equal(consentBoxes(s[k]), forms(s[k]), `${k}: every form asks for consent to the AI call`);
      assert.match(s[k], /name="phone"/, `${k}: asks for a phone number`);
    }
    assert.match(s.contact, /name="message"/, 'the contact form has its message box');
    assert.match(text(s.service), /Service: AC Installation/, "the service page's form opens with the service");
  });

  test(`${t.name} (${t.id}): an HVAC Pro client's forms ask for no AI call`, async () => {
    const s = await site(t, 'starter');
    assert.ok(forms(s.home) >= 1);
    assert.equal(consentBoxes(s.all), 0);
  });

  test(`${t.name} (${t.id}): every HVAC fact the client gave shows on the site, and no other trade is named`, async () => {
    const s = await site(t, 'growth');
    const T = text(s.all);
    const { c } = s;
    const facts = {
      phone: c.brand.phone, email: c.brand.email, license: c.brand.license, owner: 'Pat Rivera', brand: 'Carrier',
      rating: '4.8', count: '212', review: 'They came the same afternoon', reviewTown: 'Maitland', town: 'Oviedo',
      townNote: 'permit for a new condenser', price: '$149', faq: c.faq.items[0].q, firstService: c.services.items[0].t,
      lastService: c.services.items.at(-1).t, trustBadge: c.extensions.trustBadges[1],
      stat: c.about.stats[0].n,
      ...Object.fromEntries(c.hero.frictionReducers.map((f, i) => [`heroReassurance${i}`, f])),
      ...Object.fromEntries(c.finalCta.frictionReducers.map((f, i) => [`closingReassurance${i}`, f])), work: 'New condenser and line set',
      responseTime: 'Within 2 hours', offer: '$50 off your first repair', travel: '25 miles', season: 'heating tune-ups',
      serviceDetail: 'We size the system', serviceFaq: 'How long does an install take?',
    };
    for (const [k, v] of Object.entries(facts)) assert.ok(String(v ?? '').trim(), `the fixture gives ${k}: an empty fact would pass on any page`);
    const missing = Object.entries(facts).filter(([, v]) => !T.includes(String(v))).map(([k, v]) => `${k} "${v}"`);
    assert.deepEqual(missing, [], 'facts that reach no page');
    const OTHER_TRADE = /\b(roof(s|ing|er|ers)?|shingles?|storm damage|gutters?|lawns?|mow(ing|ed)?|grass|weeds?|fertiliz\w*|aerat\w*|car detailing|detailers?|ceramic coating|paint correction|vehicles?|pressure wash\w*|power wash\w*|soft wash\w*|driveways?|plumb(er|ers|ing)|drains?|sewer|water heaters?|toilets?|faucets?)\b/gi;
    assert.deepEqual([...new Set((T.match(OTHER_TRADE) ?? []).map((w) => w.toLowerCase()))], [], 'words from another trade');
  });

  test(`${t.name} (${t.id}): links the privacy page, the service pages and the town pages`, async () => {
    const s = await site(t, 'growth');
    assert.match(s.footer, /href="\/privacy"/);
    assert.match(s.all, /href="\/services\/svc-1"/);
    assert.match(s.all, /href="\/areas\/maitland"/);
    assert.match(s.home, /href="tel:/);
  });
}

test('the reassurance lines ship to client repos byte for byte', async () => {
  const { readFileSync } = await import('node:fs');
  const here = new URL('../src/lib/FormReassurance.tsx', import.meta.url);
  const there = new URL('../../template/src/lib/FormReassurance.tsx', import.meta.url);
  assert.ok(readFileSync(here).equals(readFileSync(there)));
});
