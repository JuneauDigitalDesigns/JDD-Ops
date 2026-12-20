// Stock fills only the home hero (Xander, 2026-12-20, "Hero only, labelled"). The plan "templates
// built on their own proof": a stranger's photo beside the business's own words is the strongest
// sign a site was made by a machine. So the hero alone keeps its stand-in while the client has none
// (and Intake keeps it on Still to do); every other photo place, the About photo, each service's
// photo, the owner, the crew or truck and the jobs, shows the client's photo or nothing.
//
// It used to fill the About photo and every service photo too, and the Studio preview added five
// invented jobs with stock photos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fillImagePlaceholders, placeholdersFor } from '../src/data/image-placeholders.ts';
import { presetFor } from '../src/lib/verticals.ts';

const VERTICALS = ['hvac', 'plumbing', 'roofing', 'lawn-care', 'car-detailing', 'pressure-washing'];

const bare = () => ({
  images: { hero: {}, about: {}, testimonials: {}, footer: {} },
  services: { items: [{ t: 'Repair', image: null }, { t: 'Install' }] },
  work: { projects: [], hidden: false },
  _meta: {},
});

test('an empty site gets stock in the hero and nowhere else', () => {
  for (const v of VERTICALS) {
    const { content, filled } = fillImagePlaceholders(bare(), v);
    assert.ok(filled.length > 0, `${v}: the hero still gets its stand-in`);
    for (const p of filled) assert.match(p, /^images\.hero\./, `${v}: ${p} is not a hero place`);
    assert.ok(!content.images.about.feature, `${v}: no stock About photo`);
    for (const it of content.services.items) assert.ok(!it.image?.url, `${v}: no stock service photo`);
  }
});

test('no preset ships a site with stock outside the hero', () => {
  for (const v of VERTICALS) {
    const { filled } = fillImagePlaceholders(presetFor(v), v);
    for (const p of filled) assert.match(p, /^images\.hero\./, `${v}: ${p}`);
  }
});

test('stock a previous run put in the About and service photos is taken out, literal or localized', () => {
  const set = placeholdersFor('hvac');
  const aboutUrl = set.aboutFeature.url;
  const svcUrl = set.serviceImages[0].url;
  const c = bare();
  c.images.about.feature = '/img/aaaaaaaaaaaaaaaa';
  c.services.items[0].image = { url: svcUrl, alt: 'stock' };
  c._meta = {
    placeholder_images: ['images.about.feature', 'services.items.0.image'],
    local_images: { [aboutUrl]: '/img/aaaaaaaaaaaaaaaa' },
  };
  const { content, filled } = fillImagePlaceholders(c, 'hvac');
  assert.ok(!content.images.about.feature, 'the localized stock About photo is gone');
  assert.ok(!content.services.items[0].image?.url, 'the literal stock service photo is gone');
  assert.ok(!filled.includes('images.about.feature') && !filled.includes('services.items.0.image'));
});

test('stock recorded by a previous run is taken out even when the table has since changed photos (the lead mockups)', () => {
  const c = bare();
  const old = 'https://images.unsplash.com/photo-0000000000000-retired?auto=format&fit=crop&w=1200&q=80';
  c.services.items[0].image = { url: '/img/bae0a9968302df37', alt: 'Service call (topical stock)' };
  c.images.about.feature = old;
  c._meta = {
    placeholder_images: ['services.items.0.image', 'images.about.feature'],
    local_images: { [old]: '/img/bae0a9968302df37' },
  };
  const { content } = fillImagePlaceholders(c, 'hvac');
  assert.ok(!content.services.items[0].image?.url);
  assert.ok(!content.images.about.feature);
  // A client upload in a slot that once held stock is theirs: its original is not Unsplash.
  const mine = bare();
  mine.services.items[0].image = { url: '/img/c000000000000009', alt: 'Their truck' };
  mine._meta = { placeholder_images: ['services.items.0.image'], local_images: { 'upload://truck.jpg': '/img/c000000000000009' } };
  assert.equal(fillImagePlaceholders(mine, 'hvac').content.services.items[0].image.url, '/img/c000000000000009');
});

test("the client's own About and service photos are kept", () => {
  const c = bare();
  c.images.about.feature = '/img/c000000000000001';
  c.services.items[0].image = { url: '/img/c000000000000002', alt: 'Their van' };
  const { content } = fillImagePlaceholders(c, 'hvac');
  assert.equal(content.images.about.feature, '/img/c000000000000001');
  assert.equal(content.services.items[0].image.url, '/img/c000000000000002');
});

test('the Studio preview no longer adds invented jobs', () => {
  const { content } = fillImagePlaceholders(bare(), 'hvac', { includeWork: true });
  assert.equal(content.work.projects.length, 0);
  const wizard = readFileSync(new URL('../src/app/c/[slug]/build/BuildWizard.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(wizard, /includeWork/);
});

test('the Studio\'s page frames show what the export ships, not the unfilled content', () => {
  const studio = readFileSync(new URL('../src/app/c/[slug]/build/PageStudio.tsx', import.meta.url), 'utf8');
  assert.match(studio, /studioPreviewContent\(fillImagePlaceholders\(effective, vertical, \{ sample: showsSampleContent\(slug\) \}\)\.content, composition\)/);
});
