// Client-sent facts in the console intake (Xander, 2026-11-14; boards W60 to W130, hand-over to
// intake-wizard). A client sends photos, verbatim reviews and job descriptions from the portal
// wizard for a JDD-approved town or town + service page. They reach the intake tagged "Client"
// (W130) and never publish by themselves: the operator keeps or removes each one before any export.
// Keeping imports it like the operator's own; the status written back ('accepted' / 'rejected',
// with decidedAt, never a deletion) is what the Search Console job reads to update the client's
// notice (W92).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaPageFacts } from '@jdd/schema';
import {
  clientFactItems, photoToProject, reviewToTestimonial, keepWrites, decideItem, clientPhotoUrls,
} from '../src/lib/client-facts.ts';

const content = {
  extensions: { serviceArea: ['Clermont', 'Minneola', 'Groveland'] },
  services: { items: [{ t: 'AC Repair', slug: 'ac-repair', d: '', tag: '', n: '01' }] },
  work: { projects: [] },
  testimonials: { items: [{ q: '', a: '', r: '', company: null, stars: 5 }] },
};

const record = {
  v: 1, proposalId: 'spoke:minneola:ac-repair', siteSlug: 'acme-air', town: 'Minneola', service: 'ac-repair',
  updatedAt: '2026-11-14T10:00:00Z', submittedAt: '2026-11-14T10:00:00Z',
  photos: [
    { id: 'p1', url: 'https://blob.example/onboarding/x/acme-air/coil.webp', filename: 'coil.webp', alt: 'New coil fitted', town: 'minneola', service: 'ac-repair', addedAt: '2026-11-14T09:00:00Z', status: 'pending' },
    { id: 'p2', url: 'https://blob.example/onboarding/x/acme-air/old.webp', filename: 'old.webp', alt: '', town: 'Minneola', service: 'ac-repair', addedAt: '2026-11-14T09:01:00Z', status: 'rejected', decidedAt: '2026-11-14T11:00:00Z' },
  ],
  reviews: [
    { id: 'r1', text: 'They had our AC running again the same afternoon.', name: 'Dana', town: 'Minneola', service: 'ac-repair', verbatim: true, addedAt: '2026-11-14T09:02:00Z', status: 'pending' },
  ],
  jobs: [
    { id: 'j1', text: 'Compressor would not start; replaced the capacitor.', town: 'Minneola', service: 'ac-repair', addedAt: '2026-11-14T09:03:00Z', status: 'accepted', decidedAt: '2026-11-14T11:00:00Z' },
  ],
};

test('every item is listed with its kind, page, town and service; pending first', () => {
  const items = clientFactItems([record]);
  assert.deepEqual(items.map((i) => [i.kind, i.id, i.status]), [
    ['photo', 'p1', 'pending'], ['review', 'r1', 'pending'], ['photo', 'p2', 'rejected'], ['job', 'j1', 'accepted'],
  ]);
  assert.equal(items[0].proposalId, 'spoke:minneola:ac-repair');
  assert.equal(items[0].service, 'ac-repair');
});

test('a kept photo is a job photo with its town (the client\'s spelling) and service', () => {
  const p = photoToProject(record.photos[0], content);
  assert.equal(p.town, 'Minneola');
  assert.equal(p.loc, 'Minneola');
  assert.equal(p.service, 'ac-repair');
  assert.deepEqual(p.image, { url: record.photos[0].url, alt: 'New coil fitted' });
  assert.equal(p.caption, 'New coil fitted');
  assert.equal(p.t, 'AC Repair');
  // No alt text from the client: the caption (the alt) falls back to the service in the town.
  assert.equal(photoToProject({ ...record.photos[0], alt: '' }, content).caption, 'AC Repair in Minneola');
  // A town no longer in the service area is never stored.
  assert.ok(!('town' in photoToProject({ ...record.photos[0], town: 'Atlantis' }, content)));
});

test('a kept review keeps the client\'s words, invents no rating, and is marked from the client', () => {
  const t = reviewToTestimonial(record.reviews[0], content);
  assert.equal(t.q, 'They had our AC running again the same afternoon.');
  assert.equal(t.a, 'Dana');
  assert.equal(t.stars, 0, 'the client sent no rating, so none is stored');
  assert.equal(t.source, 'client');
  assert.equal(t.town, 'Minneola');
  assert.equal(t.service, 'ac-repair');
  assert.equal(reviewToTestimonial({ ...record.reviews[0], name: null }, content).a, '');
});

test('keeping writes the item into the intake, and it then counts toward the town page', () => {
  const photo = keepWrites(content, clientFactItems([record])[0]);
  assert.equal(photo['work.projects'].length, 1);
  const review = keepWrites(content, clientFactItems([record])[1]);
  assert.equal(review['testimonials.items'].length, 1, 'the blank slot is filled, not appended');
  assert.equal(review['testimonials.items'][0].q, record.reviews[0].text);
  const after = { ...content, 'work': { projects: photo['work.projects'] }, testimonials: { items: review['testimonials.items'] } };
  const f = areaPageFacts(after, 'Minneola');
  assert.equal(f.jobs, 1);
  assert.equal(f.reviews, 1);
  // A job description writes nothing to content (no field holds it yet).
  assert.deepEqual(keepWrites(content, clientFactItems([record])[3]), {});
});

test('a decision sets only status and decidedAt on that one item, and never deletes', () => {
  const next = decideItem(record, 'photo', 'p1', 'accepted', '2026-11-14T12:00:00Z');
  assert.equal(next.photos[0].status, 'accepted');
  assert.equal(next.photos[0].decidedAt, '2026-11-14T12:00:00Z');
  assert.deepEqual({ ...next.photos[0], status: 'pending', decidedAt: undefined }, { ...record.photos[0], decidedAt: undefined });
  assert.equal(next.photos.length, 2);
  assert.deepEqual(next.reviews, record.reviews);
  assert.equal(decideItem(record, 'review', 'nope', 'rejected', 'x'), null, 'an unknown id changes nothing');
  assert.equal(decideItem(record, 'review', 'r1', 'deleted', 'x'), null, 'only accepted or rejected');
});

test('a kept photo still shows as the client\'s in the intake', () => {
  assert.deepEqual([...clientPhotoUrls([decideItem(record, 'photo', 'p1', 'accepted', 'x')])], [record.photos[0].url]);
});

test('each step shows its client facts, tagged Client, with Keep and Remove', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const path = await import('node:path');
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const read = (p) => readFileSync(path.join(root, p), 'utf8');
  const ui = read('src/components/wizard/intake/ClientFacts.tsx');
  assert.match(ui, /CLIENT_TAG = 'Client'/);
  assert.match(ui, /KEEP_LABEL = 'Keep'/);
  assert.match(ui, /REMOVE_LABEL = 'Remove'/);
  // Keep tells the agency first, and writes into the intake only once that succeeded.
  assert.match(ui, /const err = await decide\(item, status\);\s*if \(err\) setError\(err\);\s*else if \(status === 'accepted'\) for \(const \[p, v\] of Object\.entries\(keepWrites\(content, item\)\)\) setField\(p, v\);/);
  assert.match(read('src/components/wizard/intake/ServicesStep.tsx'), /f\.kind !== 'review' && f\.service === slug/);
  assert.match(read('src/components/wizard/intake/AreaStep.tsx'), /f\.kind !== 'review' && !f\.service/);
  assert.match(read('src/components/wizard/intake/ReviewsStep.tsx'), /f\.kind === 'review'/);
  // The store writes back only status and decidedAt, and checks the record didn't change first.
  const store = read('src/lib/clientFactsStore.ts');
  assert.match(store, /if \(JSON\.stringify\(again\) !== JSON\.stringify\(current\)\) continue;/);
  assert.doesNotMatch(store, /\.del\(/);
});

test('a kept job description stays in view, tagged Client, with nothing written to content', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const path = await import('node:path');
  const ui = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/components/wizard/intake/ClientFacts.tsx'), 'utf8');
  assert.match(ui, /i\.kind === 'job' && i\.status === 'accepted'/);
  assert.deepEqual(keepWrites(content, clientFactItems([record])[3]), {});
});
