// Templates are industry-agnostic (2026-12-16), so the Studio's vertical is the template's trade,
// not the business's. Found 2026-12-22 on _e2e_test_website, an HVAC business on Estimate (drawn
// for roofing): every title read "Roofing in Winter Park | Palmetto Ridge Air", "All Roofing
// Services", and the business node said RoofingContractor. Titles and schema type follow
// _meta.industry, like stock photos (stockVerticalFor) and town pages (tradeFor) already do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPageSeo, businessNode, seoVertical } from '../src/lib/pageSeo.ts';

const content = (industry) => ({
  brand: { name: 'Palmetto Ridge Air', phone: '(407) 555-0100' },
  extensions: { serviceArea: ['Orlando', 'Winter Park'] },
  services: { items: [{ name: 'AC Repair' }] },
  _meta: industry === undefined ? {} : { industry },
});
const pages = [
  { route: '', pageType: 'home', label: 'Home', sections: [] },
  { route: 'services', pageType: 'services', label: 'Services', sections: [] },
  { route: 'about', pageType: 'about', label: 'About', sections: [] },
];

test('an HVAC business on a roofing template gets HVAC titles and an HVAC business node', () => {
  const seo = buildPageSeo(content('hvac'), pages, 'roofing');
  const titles = Object.values(seo).map((p) => p.title).join('\n');
  assert.doesNotMatch(titles, /Roofing/, titles);
  assert.match(titles, /HVAC/, titles);
  assert.equal(businessNode(content('hvac'), 'roofing')['@type'], 'HVACBusiness');
});

test('the industry may be written as a label', () => {
  assert.equal(seoVertical(content('Car Detailing'), 'hvac'), 'car-detailing');
  assert.equal(seoVertical(content('Lawn Care'), 'hvac'), 'lawn-care');
});

test('no industry, or one no vertical knows, keeps the template vertical', () => {
  assert.equal(seoVertical(content(undefined), 'roofing'), 'roofing');
  assert.equal(seoVertical(content('bakery'), 'roofing'), 'roofing');
  assert.equal(seoVertical(content(undefined), null), null);
});
