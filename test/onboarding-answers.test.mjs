/**
 * What the client answered at onboarding reaches the receptionist and the portal (2026-12-22).
 *
 * The bugs: a service reached the receptionist's prompt generator as a name, a card line and a tag,
 * so everything else the client typed about it was on the website and unknown to the agent. And the
 * Google profile they gave never reached `googleReviewUrl`, which the portal's review requests need.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { agentContextFor } from '../lib/agent-context.js';
import { googleProfileUrl } from '../lib/google-profile.js';
import { promptGeneratorSystem } from '../onboard.js';

const content = () => ({
  brand: { name: 'Acme Air', short: 'Acme', phone: '(407) 555-0100', email: 'a@acme.test', address: 'Clermont, FL', license: null, tagline: '' },
  services: { items: [{
    t: 'AC repair', d: 'Cool air back fast.', tag: 'Repair', priceFrom: '$89',
    included: ['Full diagnosis', ' '], typicalJobs: ['No cooling'], typicalVisit: ['We test the system'],
    duration: 'About two hours', priceFactors: ['Age of the unit'], brands: ['Trane'], areas: ['Clermont'],
  }, { t: 'Duct cleaning', d: '', tag: '' }] },
  about: { body: 'About us.', story: ['I started with one truck.'], pillars: [], seasons: [{ key: 'spring', label: 'Spring', body: 'AC tune-ups' }] },
  extensions: { responseTime: 'within the hour', serviceRadiusMiles: '25', insured: true, ownerName: 'Pat Reyes', brandsCarried: ['Trane'], offerBadge: '$50 off this month' },
  _meta: { industry: 'hvac' },
});

test('the receptionist gets everything the client said about a service', () => {
  const [ac, ducts] = agentContextFor(content()).services;
  assert.deepEqual(ac, {
    name: 'AC repair', description: 'Cool air back fast.', tag: 'Repair',
    included: ['Full diagnosis'], typicalJobs: ['No cooling'], typicalVisit: ['We test the system'],
    usualLength: 'About two hours', whatAffectsPrice: ['Age of the unit'], brands: ['Trane'], towns: ['Clermont'],
  });
  assert.deepEqual(ducts, { name: 'Duct cleaning', description: '', tag: '' }, 'no blanks for the generator to fill');
});

test('business answers go along, and no price or offer ever does', () => {
  const ctx = agentContextFor(content());
  assert.equal(ctx.usualResponse, 'within the hour');
  assert.equal(ctx.travelMiles, '25');
  assert.equal(ctx.business.insured, true);
  assert.equal(ctx.business.owner, 'Pat Reyes');
  assert.deepEqual(ctx.ownerStory, ['I started with one truck.']);
  assert.deepEqual(ctx.seasonalPrograms, [{ season: 'Spring', program: 'AC tune-ups' }]);
  assert.doesNotMatch(JSON.stringify(ctx), /\$/);
  const no = content(); no.extensions.insured = false;
  assert.equal('insured' in agentContextFor(no).business, false);
});

test('the generator is told how to use them: no figure, and no promise from the response time', () => {
  for (const callbacks of [true, false]) {
    const sys = promptGeneratorSystem(content(), { callbacks });
    assert.match(sys, /whatAffectsPrice is only for explaining what makes a job cost more or less: never a number/);
    assert.match(sys, /usualResponse .* never as a promise, an arrival time or an ETA/);
    assert.match(sys, /NEVER quote prices/);
    assert.doesNotMatch(sys, /[[\]]/);
  }
});

test('the review link is the client\'s Google profile, and nothing else', () => {
  const x = (...urls) => ({ profiles: urls.map(([kind, url]) => ({ kind, url })) });
  assert.equal(googleProfileUrl(x(['facebook', 'https://facebook.com/acme'], ['google', ' https://maps.app.goo.gl/abc '])), 'https://maps.app.goo.gl/abc');
  for (const bad of ['', 'acme air', 'javascript:alert(1)', 'https://google.com/', 'https://www.google.com/search?q=acme', 'https://google.com.evil.test/x', 'https://yelp.com/acme']) {
    assert.equal(googleProfileUrl(x(['google', bad])), null, bad);
  }
  assert.equal(googleProfileUrl(undefined), null);
});

test('onboard.js seeds the portal\'s review link only when the record has none', () => {
  const src = readFileSync(new URL('../onboard.js', import.meta.url), 'utf8');
  assert.match(src, /priorSite\?\.googleReviewUrl \? null : googleProfileUrl\(content\?\.extensions\)/);
  assert.match(src, /const agentContext = agentContextFor\(content\);/);
});
