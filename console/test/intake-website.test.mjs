/**
 * The client's website on the build intake's "Their words" step (Xander, 2026-11-18).
 *
 * Shipped gap: the step was the only place the intake collected a client's existing website, framed
 * as the Scan feature, and lib/leadCarryover.ts carried no website from the lead card. So a website
 * already on the lead card had to be typed again, and one typed here never reached the card.
 *
 * Now, both cases the brief named:
 *   - CARRIED IN: an empty field is filled from the lead card and labelled "From the lead card";
 *   - ADDED HERE: with no website on the card, the step asks for it, and what is typed goes back to
 *     the card, with a line in the lead's activity.
 * And the rules around them: the intake's own website is never overwritten, the card's is never
 * overwritten, and a disagreement keeps the intake's and names the card's.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { leadForClient, planWebsite, sameWebsite, writeBackWebsite, WEBSITE_TEXT } from '../src/lib/intakeWebsite.ts';
import { ACTIVITY_TEXT } from '../src/lib/leadActivity.ts';

// The tsx loader compiles JSX to React.createElement, as the other render tests note.
globalThis.React = React;
const { default: WebsiteBlockEditor } = await import('../src/components/wizard/brief/blocks/WebsiteBlockEditor.tsx');
const { WebsiteLeadContext } = await import('../src/components/wizard/intake/WebsiteLeadContext.tsx');

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');

const LEAD_WITH = { id: 'lead-1', businessName: 'Rivera Roofing', websiteUrl: 'https://riveraroofing.com/', convertedSlug: 'rivera-roofing', becameClientAt: 2 };
const LEAD_WITHOUT = { ...LEAD_WITH, websiteUrl: null };

const block = (url) => ({
  kind: 'website', id: 'website', label: 'Website', channel: 'user', enabled: true, summary: '', url,
  notes: { id: 'notes', label: 'Notes from their site', defaultText: '', text: '', edited: false },
});
const render = (url, ctx) => renderToStaticMarkup(
  React.createElement(
    WebsiteLeadContext.Provider,
    { value: ctx },
    React.createElement(WebsiteBlockEditor, { block: block(url), content: {}, setField: () => {}, onUpdate: () => {} }),
  ),
);
const ctx = (lead, save = 'idle') => ({ loaded: true, lead, save, onTyped: () => {} });

// ── carried in ────────────────────────────────────────────────────────────────

test('carried in: an empty intake is prefilled from the lead card, and says so', () => {
  assert.deepEqual(planWebsite('', LEAD_WITH), { prefill: 'https://riveraroofing.com/', source: 'lead', leadDiffers: null });
  // Once in the field, it still reads as the lead card's, however either side wrote it.
  assert.deepEqual(planWebsite('riveraroofing.com', LEAD_WITH), { prefill: null, source: 'lead', leadDiffers: null });
  const html = render('https://riveraroofing.com/', ctx(LEAD_WITH));
  assert.match(html, /data-website-source="lead"/);
  assert.ok(html.includes(WEBSITE_TEXT.fromLead));
  assert.ok(html.includes(WEBSITE_TEXT.fieldLabel));
  assert.ok(!html.includes('data-website-hint'), 'no "type it here" prompt when the field is filled');
});

test('the step fills the field once, and only an empty one', () => {
  const step = read('src/components/wizard/intake/WordsStep.tsx');
  assert.match(step, /const \{ prefill \} = planWebsite\(websiteUrl, lead\);/);
  // Checked again when the change is applied, so a value typed meanwhile is never replaced.
  assert.match(step, /onUpdate\(\(b\) => \(b\.websiteUrl\?\.trim\(\) \? b : setWebsiteUrl\(b, prefill\)\)\)/);
  assert.match(step, /if \(!loaded \|\| carried\.current\) return;/);
});

// ── added here ────────────────────────────────────────────────────────────────

test('added here: no website on the card, so the step asks for one, and it goes back to the card', () => {
  assert.deepEqual(planWebsite('', LEAD_WITHOUT), { prefill: null, source: null, leadDiffers: null });
  const html = render('', ctx(LEAD_WITHOUT));
  assert.match(html, /data-website-hint/);
  assert.ok(html.includes(WEBSITE_TEXT.noneAnywhere));
  assert.ok(!html.includes(WEBSITE_TEXT.fromLead));
  assert.equal(writeBackWebsite(LEAD_WITHOUT, 'riveraroofing.com'), true);
  // Saved: the step says so.
  assert.ok(render('riveraroofing.com', ctx(LEAD_WITHOUT, 'saved')).includes(WEBSITE_TEXT.savedToLead));
  // No lead card at all: still a clear place to type it, and nowhere to save it back.
  assert.ok(render('', ctx(null)).includes(WEBSITE_TEXT.noneNoLead));
  assert.equal(writeBackWebsite(null, 'riveraroofing.com'), false);
});

test('the save back: only into an empty card, validated like the card, recorded in its activity', () => {
  const route = read('src/app/api/intake/lead-website/route.ts');
  const refuse = route.indexOf('if (!writeBackWebsite(lead, body.websiteUrl))');
  const write = route.indexOf('await patchLead(');
  assert.ok(refuse > 0 && write > refuse, 'refuses a card that has a website before any write');
  assert.match(route, /status: 409/);
  assert.match(route, /parseSalesFields\(\{ websiteUrl: body\.websiteUrl \}, lead\)/, 'the card’s own validation');
  assert.match(route, /await patchLead\(lead\.id, \{ websiteUrl: url, activity: \[\{ kind: 'field', text: ACTIVITY_TEXT\.websiteFromIntake\(url\) \}\] \}\)/);
  assert.equal(ACTIVITY_TEXT.websiteFromIntake('https://riveraroofing.com/'), 'Website added from the client intake: https://riveraroofing.com/');
  const step = read('src/components/wizard/intake/WordsStep.tsx');
  assert.match(step, /if \(!writeBackWebsite\(lead, url\)\) return;/, 'the step asks only when the card is empty');
});

// ── neither side overwrites the other ─────────────────────────────────────────

test('the intake keeps its own website; a lead card that differs is named, never applied', () => {
  const plan = planWebsite('https://rivera-new.com', LEAD_WITH);
  assert.deepEqual(plan, { prefill: null, source: 'intake', leadDiffers: 'https://riveraroofing.com/' });
  const html = render('https://rivera-new.com', ctx(LEAD_WITH));
  assert.match(html, /data-website-differs/);
  assert.ok(html.includes(WEBSITE_TEXT.leadDiffers('https://riveraroofing.com/')));
  assert.ok(html.includes(WEBSITE_TEXT.useLeads), 'using the card’s is the operator’s click');
  assert.ok(!html.includes(WEBSITE_TEXT.fromLead));
  // And the card keeps its own: nothing typed here replaces it.
  assert.equal(writeBackWebsite(LEAD_WITH, 'https://rivera-new.com'), false);
  for (const own of ['https://rivera-new.com', 'x.com']) assert.equal(planWebsite(own, LEAD_WITH).prefill, null, own);
});

test('one website, however it is typed', () => {
  assert.ok(sameWebsite('https://www.RiveraRoofing.com/', 'riveraroofing.com'));
  assert.ok(sameWebsite('http://riveraroofing.com/about/', 'https://riveraroofing.com/about'));
  assert.ok(!sameWebsite('riveraroofing.com', 'riveraroofing.net'));
  assert.ok(!sameWebsite('', ''));
});

test('the lead is the one converted into this client, the latest when two claim it', () => {
  const older = { ...LEAD_WITH, id: 'old', becameClientAt: 1 };
  const other = { ...LEAD_WITH, id: 'other', convertedSlug: 'someone-else' };
  assert.equal(leadForClient([older, LEAD_WITH, other], 'rivera-roofing').id, 'lead-1');
  assert.equal(leadForClient([other], 'rivera-roofing'), null);
});

test('outside the intake the Website block is as it was', () => {
  const html = renderToStaticMarkup(React.createElement(WebsiteBlockEditor, { block: block(''), content: {}, setField: () => {}, onUpdate: () => {} }));
  assert.ok(html.includes('Existing website'));
  assert.ok(!html.includes('data-website-hint') && !html.includes(WEBSITE_TEXT.fromLead));
});
