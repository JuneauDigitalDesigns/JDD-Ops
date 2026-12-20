// Intake › Photos (Xander approved the mockup "as drawn", 2026-11-19).
//
// The intake had no way to add photos for most of a template's photo places. The only upload was
// a service's job photos, the Studio's image panel had been deleted, and Still to do's "a job
// photo" opened a service's Summary, one click short of that upload. So the car-detailing home
// hero, logo and review photos could be set nowhere, and a test client ran on stock. What has to
// stay true:
// - Photos is the Intake's third step and lists only the places the site's template shows;
// - which sections show a place is the catalog's own `consumes`, re-read here;
// - each place's state comes from the code that puts stock there (fillImagePlaceholders);
// - an empty place stays on Still to do, in a Photos group, in the approved words;
// - "a job photo" opens the upload; the help line to the deleted picker is gone;
// - every word is the mockup's, and nothing writes a photo the client didn't give.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { INTAKE_STEPS } from '../src/lib/intake-steps.ts';
import { photoPlaces, photoState, SECTIONS_SHOWING, PLACE_PATH, HERO_MAX, initials, sentenceName } from '../src/lib/photo-places.ts';
import { PHOTO_WORDS, fill } from '../src/lib/photo-wording.ts';
import { fillImagePlaceholders, PLACEHOLDER_AVATARS } from '../src/data/image-placeholders.ts';
import { intakeTodo, attentionByStep } from '../src/lib/intake-todo.ts';
import { VERTICAL_TEMPLATES, syncServicePages } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { presetFor } from '../src/lib/verticals.ts';
import { mapIntakePath } from '../src/lib/intake-path-map.ts';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');
const walk = (dir, out = []) => {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
};

/** A gate where every service has its own page, so the service rows are the ones tested. */
const ALL_PAGES = {
  servicePageFacts: () => ({ count: 9, core: true, have: [], missing: [] }),
  qualifiesForServicePage: () => true,
  FACTS_MIN: 3, INCLUDED_MIN: 3, TYPICAL_JOBS_MIN: 2,
};
const ctxFor = (effective) => ({ effective, imported: null, edits: {}, preset: effective });

test('Photos is the Intake\'s third step', () => {
  assert.deepEqual(INTAKE_STEPS.slice(0, 4).map((s) => [s.id, s.label, s.phase, s.kind]), [
    ['business', 'Business', 'intake', 'business'],
    ['services', 'Services', 'intake', 'services'],
    ['photos', 'Photos', 'intake', 'photos'],
    ['area', 'Area & profiles', 'intake', 'area'],
  ]);
  const shell = read('src/components/wizard/brief/IntakeShell.tsx');
  assert.match(shell, /\{step\.kind === 'photos' && \(\s*<PhotosStep/);
  // The last service's Next goes to Photos now, and Photos' own Next to Area & profiles.
  assert.match(shell, /onDone=\{\(\) => select\('photos'\)\}/);
  assert.match(shell, /onNext=\{\(\) => select\('area'\)\}/);
});

test('which sections show each place is the catalog\'s own consumes', () => {
  const found = { hero: [], monogram: [], logo: [], about: [], reviews: [] };
  for (const f of walk(path.join(CONSOLE, 'src/components/catalog')).filter((f) => f.endsWith('.tsx'))) {
    const m = readFileSync(f, 'utf8').match(/consumes:\s*\[([\s\S]*?)\]/);
    if (!m) continue;
    const paths = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
    for (const id of Object.keys(found)) if (paths.includes(PLACE_PATH[id])) found[id].push(path.basename(f, '.tsx'));
  }
  for (const id of Object.keys(found)) {
    assert.deepEqual([...SECTIONS_SHOWING[id]].sort(), found[id].sort(), `${id}: a section was added or stopped showing it`);
  }
  // And each is a section the Studio can place, by that name.
  const categories = read('src/app/c/[slug]/build/categories.tsx');
  for (const name of Object.values(SECTIONS_SHOWING).flat()) {
    assert.match(categories, new RegExp(`name: '${name}'`), name);
  }
});

test('a site lists only the places its template shows', () => {
  const detail = VERTICAL_TEMPLATES['car-detailing'].build();
  // Car detailing draws the About photo since its visual upgrade (Xander, 2026-11-26).
  // The owner and the crew or truck (2026-12-20) come with the About section, after the two marks.
  assert.deepEqual(photoPlaces(detail), ['hero', 'monogram', 'logo', 'owner', 'crew', 'about', 'reviews'], 'no service pages yet');
  const withPages = syncServicePages(detail, [{ slug: 'ceramic-coating', label: 'Ceramic Coating' }]);
  assert.deepEqual(photoPlaces(withPages), ['hero', 'monogram', 'logo', 'owner', 'crew', 'about', 'services', 'reviews'], 'the two marks where the Logo was');
  // The monogram's nav and the wordmark's footer are each enough on their own.
  const footerless = { ...detail, chrome: { ...detail.chrome, footer: { categoryId: 'footer', name: 'FooterMinimal' } } };
  assert.deepEqual(photoPlaces(footerless), ['hero', 'monogram', 'owner', 'crew', 'about', 'reviews'], 'FooterMinimal draws no logo: no wordmark place');
  // A template with an About photo lists it after the two marks (the canvas note: "HVAC adds an About photo").
  assert.ok(photoPlaces(VERTICAL_TEMPLATES.hvac.build()).includes('about'));
  // A section the site doesn't use asks for nothing.
  const bare = { chrome: { nav: { categoryId: 'nav', name: 'X' }, footer: { categoryId: 'footer', name: 'Y' }, seo: { categoryId: 'seo', name: 'Z' } }, pages: [] };
  assert.deepEqual(photoPlaces(bare), []);
});

test('each place says what the site will show: the hero\'s stand-in, or the client\'s photo, or none', () => {
  const preset = presetFor('car-detailing');
  const own = (preset.services.items ?? []).slice(0, 3).map((_, index) => ({ index, slug: `s${index}` }));
  const before = photoState(preset, 'car-detailing', own);
  assert.equal(before.hero.client.length, 0, 'the preset\'s picsum hero is a stand-in');
  assert.ok(before.hero.slides.length > 0 && before.hero.slides.every((s) => s.standIn));
  assert.equal(before.logo.url, '');
  assert.equal(before.monogram.url, '');
  // Since 2026-12-20 only the hero has a stand-in: no service photo, no About photo, no owner or crew.
  assert.ok(before.services.every((s) => !s.url && !s.standIn));
  assert.equal(before.about.url, '');
  assert.equal(before.owner.url, '');
  assert.equal(before.crew.url, '');

  const after = photoState({
    ...preset,
    images: {
      ...preset.images,
      hero: { ...preset.images.hero, slides: [{ url: 'upload://a.jpg', alt: '' }] },
      footer: { ...preset.images.footer, logoImage: 'upload://logo.svg' },
      nav: { logoImage: 'upload://mark.svg' },
      owner: { portrait: 'upload://owner.jpg' },
      crew: { photo: 'upload://truck.jpg' },
    },
    services: { ...preset.services, items: preset.services.items.map((it, i) => (i === 1 ? { ...it, image: { url: 'upload://s.jpg', alt: it.t } } : it)) },
    work: { ...preset.work, projects: [{ t: 'x', service: 's1', caption: 'x', image: { url: 'upload://j.jpg', alt: 'x' } }] },
  }, 'car-detailing', own);
  assert.deepEqual(after.hero.client, [{ url: 'upload://a.jpg', alt: '' }]);
  assert.equal(after.hero.slides[0].standIn, false);
  assert.equal(after.logo.url, 'upload://logo.svg', 'the wordmark');
  assert.equal(after.monogram.url, 'upload://mark.svg', 'the monogram, its own');
  assert.deepEqual(after.services.map((s) => Boolean(s.url)), [false, true, false]);
  assert.equal(after.owner.url, 'upload://owner.jpg');
  assert.equal(after.crew.url, 'upload://truck.jpg');
  assert.equal(after.services[1].jobs, 1, 'job photos are counted by the service\'s slug');
});

test('Still to do: a Photos group, in the approved words', () => {
  const preset = presetFor('car-detailing');
  const own = (preset.services.items ?? []).map((_, index) => ({ index, slug: `s${index}` }));
  const places = ['hero', 'monogram', 'logo', 'services', 'reviews'];
  const items = intakeTodo(ALL_PAGES, { ...ctxFor(preset), photos: { places, state: photoState(preset, 'car-detailing', own) } })
    .filter((i) => i.step === 'photos');
  const total = own.length;
  assert.deepEqual(items.map((i) => [i.label, i.detail, i.status, i.optional, i.path]), [
    ['Home hero', 'Stock stand-in. Not given: the client\'s own photo.', 'notGiven', false, 'images.hero.slides'],
    // M5 and W5, approved word for word on 2026-11-19.
    ['Monogram', 'The nav shows the business name alone.', 'notGiven', true, 'images.nav.logoImage'],
    ['Wordmark', 'The footer shows the business name as text, beside the monogram if there is one.', 'notGiven', true, 'images.footer.logoImage'],
    // 2026-12-20, approved word for word.
    ['Service photos', `0 of ${total} services have a photo of their own. Their pages show no photo until they do.`, 'notGiven', false, 'services.items'],
  ]);
  assert.equal(attentionByStep(items).photos, 2, 'the optional monogram and wordmark never nag');
  assert.equal(items.find((i) => i.label === 'Wordmark').key, 'photos.logo', 'the wordmark keeps the logo\'s key');

  // Each row goes once its own mark is in, and only its own.
  const withMark = intakeTodo(ALL_PAGES, {
    ...ctxFor(preset),
    photos: { places, state: photoState({ ...preset, images: { ...preset.images, nav: { logoImage: 'upload://m.svg' } } }, 'car-detailing', own) },
  }).filter((i) => i.step === 'photos').map((i) => i.label);
  assert.ok(!withMark.includes('Monogram') && withMark.includes('Wordmark'));

  // The owner and the crew or truck, and the About photo, when the template shows them (2026-12-20).
  const proof = intakeTodo(ALL_PAGES, { ...ctxFor(preset), photos: { places: ['owner', 'crew', 'about'], state: photoState(preset, 'car-detailing', own) } })
    .filter((i) => i.step === 'photos');
  assert.deepEqual(proof.map((i) => [i.label, i.detail, i.optional, i.path]), [
    ['Owner photo', 'The owner\'s name shows without a face.', false, 'images.owner.portrait'],
    ['Crew or truck', 'No crew or truck photo on the site.', false, 'images.crew.photo'],
    ['About photo', 'No photo beside the About story.', false, 'images.about.feature'],
  ]);
  const given = intakeTodo(ALL_PAGES, {
    ...ctxFor(preset),
    photos: { places: ['owner', 'crew'], state: photoState({ ...preset, images: { ...preset.images, owner: { portrait: 'upload://o.jpg' }, crew: { photo: 'upload://c.jpg' } } }, 'car-detailing', own) },
  }).filter((i) => i.step === 'photos');
  assert.equal(given.length, 0, 'each row goes once its photo is in');

  // A place the template doesn't show asks for nothing.
  const none = intakeTodo(ALL_PAGES, { ...ctxFor(preset), photos: { places: [], state: photoState(preset, 'car-detailing', own) } });
  assert.equal(none.filter((i) => i.step === 'photos').length, 0);

  // The board has the group, after Services.
  const board = read('src/components/wizard/intake/TodoStep.tsx');
  assert.match(board, /\{ id: 'services', title: 'Services' \},\n  \{ id: 'photos', title: PHOTO_WORDS\.todo\.column \},/);
});

test('"a job photo" opens the upload, not the Summary', () => {
  const preset = presetFor('car-detailing');
  const gate = { ...ALL_PAGES, servicePageFacts: () => ({ count: 9, core: true, have: [], missing: ['photo'] }) };
  const row = intakeTodo(gate, ctxFor(preset)).find((i) => i.step === 'services');
  assert.match(row.detail, /a job photo/);
  assert.equal(row.servicePart, 'photos');
  const noPhoto = intakeTodo({ ...ALL_PAGES, servicePageFacts: () => ({ count: 9, core: true, have: [], missing: ['question'] }) }, ctxFor(preset))
    .find((i) => i.step === 'services');
  assert.equal(noPhoto.servicePart, undefined, 'anything else still opens the Summary');

  const shell = read('src/components/wizard/brief/IntakeShell.tsx');
  assert.match(shell, /part: it\.servicePart/);
  assert.match(shell, /focusPart=\{focus\.part\}/);
  const services = read('src/components/wizard/intake/ServicesStep.tsx');
  assert.match(services, /setPart\(focusPart \?\? 'summary'\);/);
  // Photos' "Job photos ›" opens that same part.
  assert.match(shell, /onServicePhotos=\{\(i\) => \{ setFocus\(\(f\) => \(\{ service: i, part: 'photos', n: f\.n \+ 1 \}\)\); select\('services'\); \}\}/);
});

test('the help line to the deleted Studio picker is gone', () => {
  assert.equal(mapIntakePath('images.hero').contentPath, 'images.hero.slides');
  for (const f of walk(path.join(CONSOLE, 'src')).filter((f) => /\.tsx?$/.test(f))) {
    const s = readFileSync(f, 'utf8').replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(s, /Studio image picker/, path.relative(CONSOLE, f));
  }
});

test('every word is the approved mockup\'s', () => {
  // Word for word from https://claude.ai/artifact/PuUEpTXZFkd4nk1RzBrMj6 (approved 2026-11-19).
  const W = PHOTO_WORDS;
  // The intro and the shot list: Xander's word-for-word approval of 2026-12-20 ("Approve as drafted").
  assert.equal(fill(W.intro, { template: sentenceName('Car Detailing') }), 'Every place the Car detailing template shows a photo. Upload the client\'s own. Only the home hero keeps a stock stand-in while it\'s empty, and it stays on Still to do. Every other place shows nothing until there\'s a photo.');
  assert.equal(W.shotList, 'Ask the client for these, taken on a phone in daylight: themselves, the crew or the truck, and three to six recent jobs with the town and the year of each.');
  assert.deepEqual(W.owner, {
    title: 'Owner photo',
    line: 'Beside the owner\'s name on the home page and in About. Without one, the name shows alone.',
    rules: 'Portrait 4:5 · at least 1200 px wide · up to 8 MB',
  });
  assert.deepEqual(W.crew, {
    title: 'Crew or truck',
    line: 'The crew at work, or the truck with the business name on it. Without one, no crew photo shows.',
    rules: 'Landscape 3:2 · at least 1536 px wide · up to 8 MB',
  });
  assert.deepEqual([W.todo.ownerLabel, W.todo.ownerDetail, W.todo.crewLabel, W.todo.crewDetail],
    ['Owner photo', 'The owner\'s name shows without a face.', 'Crew or truck', 'No crew or truck photo on the site.']);
  assert.match(read('src/lib/photo-wording.ts'), /Approved by Xander, 2026-12-20[^\n]*\n\s*aboutDetail: 'No photo beside the About story\.'/, 'the About row\'s line, approved word for word');
  assert.equal(W.hero.title, 'Home hero');
  assert.equal(W.hero.line, 'Behind the headline on the home page. One to five photos; they rotate in this order.');
  assert.equal(W.hero.rules, 'Landscape 16:10 · at least 2048 px wide · JPEG, PNG, WebP, AVIF or GIF · up to 8 MB each');
  assert.equal(fill(W.hero.stockCaption, { n: 1 }), '1 · Stock photo');
  assert.deepEqual([W.hero.standInBadge, W.hero.upload, W.hero.drop], ['STAND-IN', 'Upload photos', 'or drop them here']);
  // M1 to M4 and W1 to W4, approved word for word on 2026-11-19; the single Logo's words retired.
  assert.deepEqual(W.monogram, {
    title: 'Monogram',
    line: 'In the nav, beside the business name, and in the footer when there\'s no wordmark. Without one, the nav shows the name alone.',
    rules: 'Square · at least 256 px · SVG, or PNG with a clear background · up to 8 MB',
    upload: 'Upload monogram',
  });
  assert.deepEqual(W.wordmark, {
    title: 'Wordmark',
    line: 'In the footer, in place of the business name. Without one, the footer shows the name as text, beside the monogram if there is one.',
    rules: 'Wide, up to 5:1 · at least 600 px wide · SVG, or PNG with a clear background · up to 8 MB',
    upload: 'Upload wordmark',
  });
  assert.equal(W.logo, undefined, 'the single Logo place is retired');
  // Each mark has its own place in the step, with its own words and field.
  const marks = read('src/components/wizard/intake/PhotosStep.tsx');
  assert.match(marks, /\{places\.includes\('monogram'\) && <MonogramPlace url=\{state\.monogram\.url\}/);
  assert.match(marks, /\{places\.includes\('logo'\) && <WordmarkPlace url=\{state\.logo\.url\}/);
  assert.match(marks, /useUploader\(PLACE_PATH\.monogram, \(\[ref\]\) => setField\(PLACE_PATH\.monogram, ref\)\)/);
  assert.match(marks, /<Place id="monogram" title=\{W\.monogram\.title\}.* line=\{W\.monogram\.line\} rules=\{W\.monogram\.rules\}>/);
  assert.match(marks, /<Place id="logo" title=\{W\.wordmark\.title\}.* line=\{W\.wordmark\.line\} rules=\{W\.wordmark\.rules\}>/);
  const all = JSON.stringify(PHOTO_WORDS);
  for (const gone of ['In the nav and the footer. Without one, the business name shows as text.', 'Upload logo', '"Logo"', '"The business name shows as text."']) {
    assert.ok(!all.includes(gone), `retired: ${gone}`);
  }
  assert.equal(W.services.line, 'The photo at the top of each service\'s own page. Job photos, the "Our work" row on that page and on town pages, stay in Services › Photos.');
  assert.equal(W.services.rules, 'Landscape 3:2 · at least 1536 px wide · up to 8 MB');
  assert.equal(fill(W.services.given, { given: 0, total: 11 }), '0 of 11 given');
  assert.deepEqual([W.services.colService, W.services.colPhoto, W.services.colJobs, W.services.noJobs, W.services.upload, W.services.jobPhotos],
    ['SERVICE', 'PAGE PHOTO', 'JOB PHOTOS', 'None yet', 'Upload', 'Job photos ›']);
  assert.equal(fill(W.services.more, { n: 5 }), 'Show 5 more services');
  assert.equal(W.reviews.line, 'Beside each review. Without one, the reviewer\'s initials show.');
  assert.equal(W.reviews.rules, 'Square · at least 256 px · up to 8 MB');
  assert.equal(W.reviews.add, 'Add photo');
  assert.deepEqual([W.stockStandIn, W.notGiven, W.optional], ['Stock stand-in', 'Not given', 'Optional']);
  assert.equal(W.rail.title, 'THIS TEMPLATE\'S PHOTOS');
  assert.equal(fill(W.rail.count, { given: 0, total: 11 }), '0 / 11');
  assert.equal(W.rail.portal, 'Photos the client sent from their portal land here too, waiting for Keep or Remove.');
  assert.equal(W.rail.next, 'Next: Area & profiles');
  assert.equal(W.todo.column, 'Photos');

  // The step writes no words of its own: every string is one of these, or the console's already.
  const step = read('src/components/wizard/intake/PhotosStep.tsx');
  // Text in JSX: after a tag or an expression, up to the next one, with no code in it.
  const jsxText = [...step.matchAll(/[>}]([^<>{}=;()`'"]*[A-Za-z][^<>{}=;()`'"]*)[<{]/g)]
    .map((m) => m[1].trim())
    .filter((t) => t && !/^(catch|else|finally)$/.test(t));
  assert.deepEqual(jsxText, [], 'literal words in the step');
  assert.deepEqual([...step.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]), ['Remove photo'], 'the job photos\' existing label');
});

test('nothing writes a photo the client didn\'t give', () => {
  const step = read('src/components/wizard/intake/PhotosStep.tsx');
  assert.doesNotMatch(step, /image-placeholders|PLACEHOLDER_AVATARS|unsplash|picsum/);
  // Every write is an upload's ref, or empty to put the place back on its stand-in.
  const writes = [...step.matchAll(/setField\(([^;]+?)\);?\n/g)].map((m) => m[1]);
  assert.ok(writes.length >= 8);
  for (const w of writes) {
    assert.match(w, /ref|refs|withAvatar|client\.filter|''|url: '', alt: ''/, w);
  }
  // The hero keeps the client's photos and the new ones, never more than five.
  assert.match(step, /\[\.\.\.client, \.\.\.refs\.map\(\(url\) => \(\{ url, alt: '' \}\)\)\]\.slice\(0, HERO_MAX\)/);
  assert.equal(HERO_MAX, 5);
  // The upload says which field it is for, so the two marks alone may be SVGs (the route's rule).
  assert.match(step, /fd\.append\('path', path\);/);
  assert.equal(PLACE_PATH.logo, 'images.footer.logoImage', "the wordmark keeps the single logo's field");
  assert.equal(PLACE_PATH.monogram, 'images.nav.logoImage');
  assert.match(step, /accept=\{path === PLACE_PATH\.logo \|\| path === PLACE_PATH\.monogram \? 'image\/\*,\.svg' : 'image\/\*'\}/);
  assert.match(read('src/app/api/build/upload/route.ts'), /SVG_LOGO_PATHS = new Set\(\['images\.nav\.logoImage', 'images\.footer\.logoImage'\]\)/);
});

test("the five words for states the mockup doesn't draw, as approved (S1 to S5)", () => {
  const W = PHOTO_WORDS;
  assert.equal(fill(W.hero.clientCaption, { n: 1 }), '1 · Client photo');
  assert.equal(W.given, 'Given');
  assert.equal(W.services.clientPhoto, 'Client photo');
  assert.deepEqual(W.about, { title: 'About photo', line: 'Beside the story in the About section.', rules: 'Portrait 4:5 · at least 1536 px wide · up to 8 MB' });
  assert.equal(W.servicesNext, 'Next: Photos');
  assert.match(read('src/components/wizard/intake/ServicesStep.tsx'), /<>\{PHOTO_WORDS\.servicesNext\}<\/>/);
  assert.equal(initials('Maria de la Cruz'), 'MD');
  assert.equal(initials(''), '?');
  assert.equal(sentenceName('HVAC'), 'HVAC');
  assert.equal(sentenceName('Pressure Washing'), 'Pressure washing');
});

// Q1 (Xander, 2026-11-19: "Initials, no stock"): a stranger's face beside a real, named review is an
// invented photo. Review photos are never stock; a previous run's stock is taken out.
test('review photos are never stock: initials show, and old stock headshots go', () => {
  const bare = presetFor('car-detailing');
  const none = fillImagePlaceholders({ ...bare, images: { ...bare.images, testimonials: {} } }, 'car-detailing');
  assert.ok(!(none.content.images.testimonials.avatars ?? []).length, 'none added');
  assert.ok(!none.filled.includes('images.testimonials.avatars'));

  // Stock an earlier export wrote, as a URL and localized: taken out.
  const literal = fillImagePlaceholders({ ...bare, images: { ...bare.images, testimonials: { avatars: [...PLACEHOLDER_AVATARS] } } }, 'car-detailing');
  assert.deepEqual(literal.content.images.testimonials.avatars, []);
  const localized = fillImagePlaceholders({
    ...bare,
    images: { ...bare.images, testimonials: { avatars: ['/img/stockface', '/img/clientface'] } },
    _meta: { ...bare._meta, placeholder_images: ['images.testimonials.avatars'], local_images: { [PLACEHOLDER_AVATARS[0]]: '/img/stockface', 'upload://me.jpg': '/img/clientface' } },
  }, 'car-detailing');
  assert.deepEqual(localized.content.images.testimonials.avatars, ['', '/img/clientface'], "the client's kept, in its place");

  // The client's own are kept as they are.
  const own = fillImagePlaceholders({ ...bare, images: { ...bare.images, testimonials: { avatars: ['upload://a.jpg'] } } }, 'car-detailing');
  assert.deepEqual(own.content.images.testimonials.avatars, ['upload://a.jpg']);

  // The review sections draw initials when there is no photo.
  assert.match(read('src/components/catalog/testimonials/DetailReviews.tsx'), /\{photoAt\(at\) \? \(/);
  assert.match(read('src/components/catalog/testimonials/DetailReviews.tsx'), /<ReviewAvatar name=\{t\.a\}/);
});

// Q2 (Xander, 2026-11-19: "Client photos only"): once one hero photo is the client's, no stock rotates
// beside it. A hero with none of theirs keeps its stand-ins.
test("the hero is the client's photos only once it has one", () => {
  const bare = presetFor('car-detailing');
  const stock = fillImagePlaceholders(bare, 'car-detailing');
  assert.ok(stock.filled.some((f) => f.startsWith('images.hero.slides.')), 'no client photo: stand-ins as before');
  assert.ok(stock.filled.includes('images.hero.portrait'));

  const picsum = bare.images.hero.slides[0].url;
  assert.match(picsum, /picsum/);
  const mixed = fillImagePlaceholders({
    ...bare,
    images: { ...bare.images, hero: { portrait: picsum, slides: [{ url: picsum, alt: '' }, { url: 'upload://mine.jpg', alt: 'Ours' }] } },
  }, 'car-detailing');
  assert.deepEqual(mixed.content.images.hero.slides, [{ url: 'upload://mine.jpg', alt: 'Ours' }], 'stand-ins out, none added');
  assert.equal(mixed.content.images.hero.portrait, 'upload://mine.jpg', 'the single-photo heroes show it too');
  assert.ok(!mixed.filled.some((f) => f.startsWith('images.hero.')), 'nothing recorded as stock');

  // And the step shows exactly that: one client photo, no stand-in beside it.
  const state = photoState({ ...bare, images: { ...bare.images, hero: { slides: [{ url: picsum, alt: '' }, { url: 'upload://mine.jpg', alt: '' }] } } }, 'car-detailing', []);
  assert.deepEqual(state.hero.slides.map((x) => [x.url, x.standIn]), [['upload://mine.jpg', false]]);
  assert.deepEqual(state.hero.client, [{ url: 'upload://mine.jpg', alt: '' }]);
});
