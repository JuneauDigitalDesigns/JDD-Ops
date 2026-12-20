// The HVAC trade mockup and the three e2e test sites always show stock photos and sample jobs
// where nothing was given (Xander, 2026-12-20). They are demos: a lead is shown the mockup as
// their site to be, and the test sites prove every section works. A real client keeps the rule
// "Hero only, labelled" (stock-hero-only.test.mjs), and so does every other trade mockup for now.
//
// Before this, PR 289's rule emptied their About and service photos and their jobs like any
// client's, so the live demos lost whole sections.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fillImagePlaceholders, placeholdersFor } from '../src/data/image-placeholders.ts';
import { effectiveContent } from '../src/lib/effectiveContent.ts';
import { showsSampleContent } from '../src/lib/sampleShowcase.ts';
import { presetFor } from '../src/lib/verticals.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const bare = () => ({
  images: { hero: {}, about: {}, testimonials: {}, footer: {} },
  services: { items: [{ t: 'Repair', image: null }, { t: 'Install' }, { t: 'Tune' }] },
  work: { projects: [], hidden: true },
  _meta: {},
});

test('the HVAC mockup and the three test sites are demos; every other site is not', () => {
  for (const s of ['_mockup_hvac', '_e2e_test_website', '_e2e_test_starter', '_e2e_test_growth']) {
    assert.equal(showsSampleContent(s), true, s);
  }
  for (const s of ['_mockup_roofing', '_mockup_lawn_care', 'acme_hvac', '', null, undefined, 'e2e_test_growth']) {
    assert.equal(showsSampleContent(s), false, String(s));
  }
});

test('a demo gets stock in the About photo, every service photo and sample jobs', () => {
  for (const v of ['hvac', 'roofing', 'car-detailing']) {
    const set = placeholdersFor(v);
    const { content, filled } = fillImagePlaceholders(bare(), v, { sample: true });
    assert.equal(content.images.about.feature, set.aboutFeature.url, `${v}: About photo`);
    content.services.items.forEach((it, i) => assert.ok(it.image?.url, `${v}: service ${i} photo`));
    assert.ok(filled.includes('images.about.feature') && filled.includes('services.items.2.image'), `${v}: recorded as stock`);
    assert.equal(content.work.projects.length, set.workProjects.length, `${v}: sample jobs`);
    assert.equal(content.work.hidden, false, `${v}: the jobs section shows`);
  }
});

test('a demo keeps what was given: its own photos and its own jobs', () => {
  const c = bare();
  c.images.about.feature = '/img/own-about';
  c.services.items[0].image = { url: '/img/own-service', alt: 'Our van' };
  c.work = { hidden: false, projects: [{ title: 'Our job', location: 'Ocoee', img: '/img/own-job' }] };
  const { content } = fillImagePlaceholders(c, 'hvac', { sample: true });
  assert.equal(content.images.about.feature, '/img/own-about');
  assert.equal(content.services.items[0].image.url, '/img/own-service');
  assert.deepEqual(content.work.projects.map((p) => p.title), ['Our job']);
});

test('a demo keeps its sample jobs through the Studio; a client loses them', () => {
  const sampleJob = placeholdersFor('hvac').workProjects[0];
  const imported = { ...presetFor('hvac'), work: { hidden: false, projects: [{ ...sampleJob }] } };
  assert.equal(effectiveContent('hvac', imported, null, {}, { sample: true }).work.projects.length, 1);
  assert.equal(effectiveContent('hvac', imported, null, {}).work.projects?.length ?? 0, 0);
});

test('the Studio, Intake and the export all ask the same question by slug', () => {
  const wizard = read('src/app/c/[slug]/build/BuildWizard.tsx');
  assert.match(wizard, /const sample = showsSampleContent\(slug\)/);
  assert.match(wizard, /effectiveContent\(vertical, imported, generated, edits, \{ sample \}\)/);
  assert.match(wizard, /fillImagePlaceholders\(effective, vertical, \{ sample \}\)/);
  assert.match(read('src/app/c/[slug]/build/PageStudio.tsx'), /fillImagePlaceholders\(effective, vertical, \{ sample: showsSampleContent\(slug\) \}\)/);
  assert.match(read('src/components/wizard/IntakeStep.tsx'), /photoState\(effective, vertical, ownPages, \{ sample: showsSampleContent\(slug\) \}\)/);
  const route = read('src/app/api/build/export/route.ts');
  assert.match(route, /const sample = showsSampleContent\(slug\)/);
  assert.match(route, /withPlaceholders\([^)]*sample\)/);
  assert.match(route, /if \(sample\) return c;[^]*stripSampleProjects\(c\)/);
});

test('stock follows the business\'s industry, not the template\'s trade', () => {
  // Templates are industry-agnostic (2026-12-16): an HVAC company on a template first drawn for
  // car detailing got car photos in its hero and, on a demo, its services.
  const hvac = placeholdersFor('hvac');
  for (const industry of ['hvac', 'HVAC']) {
    const c = { ...bare(), _meta: { industry } };
    const { content } = fillImagePlaceholders(c, 'car-detailing', { sample: true });
    assert.equal(content.images.about.feature, hvac.aboutFeature.url, `${industry}: About photo`);
    assert.ok(hvac.serviceImages.some((p) => p.url === content.services.items[0].image.url), `${industry}: service photo`);
    assert.ok(content.images.hero.slides.every((s) => !placeholdersFor('car-detailing').heroSlides?.some((h) => h.url === s.url)), `${industry}: no car hero`);
  }
  const unknown = { ...bare(), _meta: { industry: 'Pool cleaning' } };
  assert.equal(fillImagePlaceholders(unknown, 'roofing', { sample: true }).content.images.about.feature, placeholdersFor('roofing').aboutFeature.url,
    'an industry with no stock set falls back to the template\'s');
});
