// The privacy policy every client site publishes at /privacy, and the link to it on every footer.
//
// The text was approved word for word by Xander on 2026-11-16, with his answers to the 17 review
// points (client-privacy-policy Artifact), and updated on 2026-12-23 for the missed-call list, texts,
// review feedback, customer records, text-back and the form message check. This file holds it to that: each approved sentence is
// asserted verbatim, so a reworded sentence fails here before it ships on a client's site. The
// sections a site shows depend on what the client really has (an AI receptionist, AI callbacks);
// a policy describing calls a web-only site never records, or hiding callbacks a Growth site
// places, is a false policy, so both sides of each condition are rendered.
//
// Before this, no client site had a privacy policy, and the footers' "Privacy Policy" link
// pointed at "#".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(CONSOLE, '..');
const PRIVACY = path.join(OPS, 'template', 'src', 'app', 'privacy');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const plain = (html) => html.replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|li|h1|h2|address)>/g, '\n').replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/[ \t]+/g, ' ');

const BUSINESS = 'Tracewell Heating & Air';
function content({ email = 'office@tracewell.example', address = '120 Park Ave, Winter Park, FL 32789', sab = null, phone = '(407) 555-0142' } = {}) {
  return {
    brand: { name: BUSINESS, email, phone, phoneHref: 'tel:+14075550142', address },
    extensions: { serviceAreaBusiness: sab },
  };
}
async function policy(c, receptionist, callback) {
  const mod = await import(pathToFileURL(path.join(PRIVACY, 'PrivacyPolicy.tsx')).href);
  return plain(renderToStaticMarkup(React.createElement(mod.default, { content: c, receptionist, callback })));
}
const has = (t, s) => assert.ok(t.includes(s), `missing: ${s}`);
const lacks = (t, s) => assert.ok(!t.includes(s), `should not show: ${s}`);

// Every sentence every site shows, word for word.
const ALWAYS = [
  'Privacy Policy',
  'Last updated: December 23, 2026',
  `This policy explains what ${BUSINESS} collects through this website and our phone line, why we collect it, who handles it for us, and how long we keep it.`,
  `${BUSINESS} runs this website and decides how the information you give us is used.`,
  'It handles your information only on our behalf, to provide those services.',
  'When you send an inquiry through our website. Your name, the phone number or email address you enter, and any message you write.',
  'When you visit the site. Like any website, our hosting provider receives your IP address and basic details about your browser and device when a page loads. We count visits with Vercel Web Analytics, which does not use third-party cookies and does not identify you personally. We don\'t use Google Analytics, advertising cookies or tracking pixels.',
  'To keep out spam. Our inquiry form uses Cloudflare Turnstile to check that a person, not an automated program, is sending it. To do that, Cloudflare looks at your IP address and technical details about your browser and device. It does not read what you type into the form. Cloudflare also uses these details to improve its bot detection. We also use your IP address, phone number and email address to limit repeated submissions.',
  'To answer your inquiry and provide the service you asked about.',
  'To keep a record of our calls and inquiries.',
  'To keep our form free of spam and abuse.',
  'To understand how many people visit the site and which pages they use.',
  'To see how the site appears in Google search results. Juneau Digital Designs uses Google Search Console for this, which shows totals such as search terms and clicks and does not identify you.',
  'We do not sell your personal information, and we do not share it for advertising.',
  'If you give us your mobile number and agree to texts, on our form or on a call, we may text you about your inquiry. These texts are about your inquiry only, never marketing. Agreeing is optional. Message frequency varies, and message and data rates may apply. Reply STOP to stop the texts, or HELP for help.',
  'No mobile information is sold, rented or shared with third parties or affiliates for marketing or promotional purposes. Your number is shared only with our messaging provider, to deliver the texts. Text messaging opt-in data and consent records are not shared with any third party.',
  'Cloudflare: form protection',
  'Resend: emails to our team',
  'Twilio: phone calls and text messages',
  'Google: Search Console',
  'We may also share information when the law requires it, or to protect someone\'s safety or our rights.',
  'Records used to limit repeated submissions: deleted within one day.',
  'You can ask us what information we hold about you, or ask us to correct or delete it, by contacting us below. We will respond within 30 days. We may need to keep some records where the law requires it, such as proof that you agreed to a call or a text. To stop texts, reply STOP.',
  'This site is not meant for children under 13, and we don\'t knowingly collect their information.',
  'We and Juneau Digital Designs use reasonable safeguards, including encryption whenever information travels between your browser and this site. No system is perfectly secure.',
  'We may update this policy. The date at the top shows when it last changed.',
];
const RECEPTIONIST = [
  'Juneau Digital Designs builds and hosts this website and runs our inquiry form, phone answering, call log and customer records for us.',
  'When you call us. Calls ring our team first. If nobody answers, our AI receptionist answers for us, and it tells you at the start of the call that the call is recorded. On those calls we collect the number you call from, what you tell us (such as your name, a number to call you back on, your address, your email address and what you need), a recording of the call, a written transcript and a summary. Calls our team answers are not recorded. If you hang up before we can help you, we keep your number and the time you called, so we can call you back.',
  'When you text us. The number you text from and what you write.',
  'When you send us feedback on our review page. Your star rating, what you write, and your name and contact details if you add them.',
  'When we work for you. Your contact details, your appointments and jobs, our notes, our messages with you, details of your equipment, and photos of your equipment and our work.',
  'We also use your IP address, phone number and email address to limit repeated submissions. An AI model may read the message you write, to check that it is a genuine request.',
  'To let our team know about your inquiry, call or text, with a text, email or notification to our own devices that may include your name, your number and what you need.',
  'To keep track of the work we do for you, and to remind us when your equipment is due for service.',
  'Vercel: website hosting, visit counts and photo storage',
  'Upstash: storage of inquiries, messages, missed calls and customer records',
  'Anthropic: the AI model that checks messages sent through the contact form',
  'Inquiries sent through our form or by text: deleted automatically about 13 months after they were last updated, or sooner if we delete them.',
  'Feedback from our review page: deleted automatically about 13 months after it was last updated.',
  'Missed calls, where you hung up before we could help you: deleted from our missed call list 30 days after the call.',
  'Customer records, including messages, job notes, equipment details and photos: kept for as long as we need them while we use Juneau Digital Designs, and deleted within 60 days after we stop.',
  'Numbers that texted STOP, or that we have asked for a review: kept, so that we don\'t text them again.',
  'Call recording',
  'Florida law requires everyone on a call to consent before it is recorded. Our AI receptionist says at the start of every call it handles that the call is recorded. If you don\'t want to be recorded, you can end the call and contact us by email instead.',
  'Juneau Digital Designs, and the providers it uses to run this site and our phone line for us:',
  'Retell AI: the AI receptionist, call recordings, transcripts and summaries',
  'OpenAI: the AI model the receptionist uses, through Retell AI',
  'Make.com: moving call details into our call log',
  'Airtable: our call log',
  'Call details and summaries: kept in our call log while we use Juneau Digital Designs, and deleted within 60 days after we stop.',
  'Call recordings and transcripts: deleted automatically one year after the call.',
];
const CALLBACK = [
  'If you tick the box agreeing to a call back or a text, we also keep a record of that agreement: the words you agreed to, the page you were on, the time, your IP address and your browser type.',
  'To call or text you back, if you ticked the box asking us to.',
  'To tell our AI receptionist what your request is about before it calls you.',
  'Calls back from our AI receptionist',
  'If you tick the box on our form agreeing to a call back, our AI receptionist may call you at the number you entered, about your request, using an AI-generated voice. The call is recorded, and it starts by saying so. We call only people who ticked the box. You don\'t have to agree in order to buy anything, and you can phone us instead.',
  'Your agreement to a call back or a text: kept for five years, as proof of that agreement.',
];

test('Growth and Enterprise: every approved sentence, callbacks included', async () => {
  const t = await policy(content(), true, true);
  for (const s of [...ALWAYS, ...RECEPTIONIST, ...CALLBACK]) has(t, s);
});

test('Starter with a receptionist: calls and recording, no callbacks', async () => {
  const t = await policy(content(), true, false);
  for (const s of [...ALWAYS, ...RECEPTIONIST]) has(t, s);
  for (const s of CALLBACK) lacks(t, s);
});

test('web-only: no receptionist, no recording, no callbacks', async () => {
  const t = await policy(content(), false, false);
  for (const s of ALWAYS) has(t, s);
  for (const s of [...RECEPTIONIST, ...CALLBACK]) lacks(t, s);
  has(t, 'Juneau Digital Designs builds and hosts this website and runs our inquiry form for us.');
  has(t, 'Juneau Digital Designs, and the providers it uses to run this site for us:');
  has(t, 'To let our team know about your inquiry, with a text, email or notification to our own devices that may include your name, your number and what you need.');
  has(t, 'Vercel: website hosting and visit counts\n');
  has(t, 'Upstash: storage of inquiries\n');
  has(t, 'Inquiries sent through our form: deleted automatically about 13 months after they were last updated, or sooner if we delete them.');
  // The review page, the Customers board, the Missed list and the message check start at Pro.
  for (const vendor of ['Retell', 'OpenAI', 'Make.com', 'Airtable', 'Anthropic']) lacks(t, vendor);
  for (const s of ['review page', 'Missed calls', 'Customer records', 'equipment', 'AI model']) lacks(t, s);
});

test('house style: "inquiry", and no dashes in copy', async () => {
  const t = await policy(content(), true, true);
  for (const s of ['enquir', '—', '–']) lacks(t, s); // "inquiry" only; no dashes in copy
});

test('the contact block is filled from site.ts', async () => {
  const t = await policy(content(), true, true);
  has(t, `Contact us\n${BUSINESS}\n120 Park Ave, Winter Park, FL 32789\nEmail: office@tracewell.example\nPhone: (407) 555-0142`);
});

test('a service-area business keeps its street address off this page too', async () => {
  const t = await policy(content({ sab: true }), true, true);
  lacks(t, '120 Park Ave');
  has(t, `Contact us\n${BUSINESS}\nEmail: office@tracewell.example`);
});

test("no email on file: JDD's privacy address stands in", async () => {
  const t = await policy(content({ email: '' }), true, true);
  lacks(t, 'Email:');
  has(t, 'Or write to Juneau Digital Designs, which runs this site for us: privacy@juneaudigitaldesigns.com');
});

test('each section has a stable anchor, so /privacy#text-messages can be quoted (carrier registration)', async () => {
  const mod = await import(pathToFileURL(path.join(PRIVACY, 'PrivacyPolicy.tsx')).href);
  for (const [r, c] of [[true, true], [true, false], [false, false]]) {
    const html = renderToStaticMarkup(React.createElement(mod.default, { content: content(), receptionist: r, callback: c }));
    assert.match(html, /<section[^>]*id="text-messages"[^>]*>\s*<h2[^>]*>Text messages<\/h2>/);
    assert.match(html, /id="contact-us"/);
  }
});

// ─── the footer link ────────────────────────────────────────────────────────────────────────

const FOOTERS = ['FooterColumns', 'FooterMinimal', 'HvacFooter', 'RoofingFooter', 'LawnFooter', 'PlumbingFooter', 'DetailFooter', 'WashFooter'];
async function footerHtml(name, c) {
  const mod = await import(`../src/components/catalog/footer/${name}.tsx`);
  return renderToStaticMarkup(React.createElement(mod.default, { content: c }));
}
const privacyLinks = (html) => [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>(?:<[^>]+>)*Privacy Policy/g)].map((m) => m[1]);

test('every footer links to /privacy, exactly once', async () => {
  for (const name of FOOTERS) {
    const links = privacyLinks(await footerHtml(name, structuredClone(HVAC)));
    assert.deepEqual(links, ['/privacy'], `${name}: ${JSON.stringify(links)}`);
  }
});

test("a preset's \"Privacy Policy\" link to \"#\" is pointed at /privacy, and one is added when the list lacks it", async () => {
  const preset = structuredClone(HVAC);
  assert.ok(preset.footer.legalLinks.some((l) => l.label === 'Privacy Policy' && l.href === '#'), 'the preset no longer ships the dead link this guards');
  const none = structuredClone(HVAC);
  none.footer.legalLinks = [];
  const other = structuredClone(HVAC);
  other.footer.legalLinks = [{ label: 'Terms of Service', href: '/terms' }];
  for (const name of ['FooterColumns', 'FooterMinimal']) {
    for (const c of [preset, none, other]) assert.deepEqual(privacyLinks(await footerHtml(name, c)), ['/privacy'], name);
  }
  // FooterMinimal still shows the phone when the client has no legal links.
  assert.match(await footerHtml('FooterMinimal', none), /href="tel:/);
});

// ─── the "Leave a review" footer link (review funnel, 2026-11-30) ─────────────────────────────
// Every site also publishes the customer review funnel at /review, and every footer links to it
// right beside the privacy link. A dropped link fails here. /review is deliberately NOT in the
// sitemap (the page ships robots:noindex) — the footer link is how customers find it.

const reviewLinks = (html) => [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>(?:<[^>]+>)*Leave a review/g)].map((m) => m[1]);

test('every rendered footer links to /review (Leave a review), exactly once', async () => {
  for (const name of FOOTERS) {
    const links = reviewLinks(await footerHtml(name, structuredClone(HVAC)));
    assert.deepEqual(links, ['/review'], `${name}: ${JSON.stringify(links)}`);
  }
});

// Source scan over ALL footers (the rendered list above omits some template variants). Every
// footer file carries the /review link beside its /privacy link, so a dropped link in any one
// fails CI regardless of the render fixtures.
const ALL_FOOTERS = [
  'DetailFooter', 'DetailLanesFooter', 'FooterColumns', 'FooterMinimal', 'HvacFooter',
  'HvacFrameFooter', 'LawnFooter', 'LawnPlanBarFooter', 'PlumbingDeskFooter', 'PlumbingFooter',
  'RoofingFooter', 'RoofingHorizonFooter', 'WashFooter',
];

test('every footer source carries both the /privacy and /review links', () => {
  for (const name of ALL_FOOTERS) {
    const src = read(path.join(CONSOLE, 'src', 'components', 'catalog', 'footer', `${name}.tsx`));
    assert.match(src, /href="\/privacy"/, `${name} lost its /privacy link`);
    assert.match(src, /href="\/review"[^>]*>Leave a review/, `${name} is missing the /review link`);
  }
});

// ─── the sitemap and the export ─────────────────────────────────────────────────────────────

test('the sitemap lists /privacy beside the pages', () => {
  const src = read(path.join(OPS, 'template', 'src', 'app', 'sitemap.ts'));
  assert.match(src, /new URL\('\/privacy', /, 'the sitemap must add the privacy page');
});

test("the export writes the privacy page after the pages, from the client's own env", () => {
  const src = read(path.join(CONSOLE, 'src', 'app', 'api', 'build', 'export', 'route.ts'));
  const wire = src.indexOf('wirePages(repoRoot, slug, composition');
  const single = src.indexOf('wirePage(repoRoot, slug, entries)');
  const write = src.indexOf('writeSitePrivacy(');
  assert.ok(wire > 0 && single > 0 && write > wire && write > single, 'writeSitePrivacy must run after the home page is written: it reads the chrome from it');
  // The repo is a staged copy during an export, so the env path is named, never "beside the repo".
  assert.match(src, /privacyFlagsFromEnvFile\(resolve\(repoRoot, 'clients', slug, '\.env\.local'\)\)/);
});

test('the export live-log narrates the privacy and review page writes (parity with onboard.js)', () => {
  // onboard.js logs "Wrote …" for both pages; the console export was silent about them. Each write
  // now emits a step() the UI shows, placed right before its write so the log reads in order.
  const src = read(path.join(CONSOLE, 'src', 'app', 'api', 'build', 'export', 'route.ts'));
  const privacyStep = src.indexOf("step('Writing the privacy policy at /privacy…')");
  const privacyWrite = src.indexOf('writeSitePrivacy(');
  const reviewStep = src.indexOf("step('Writing the customer review funnel at /review…')");
  const reviewWrite = src.indexOf('writeSiteReview(');
  assert.ok(privacyStep > 0 && privacyStep < privacyWrite, 'the privacy write must be narrated just before it runs');
  assert.ok(reviewStep > 0 && reviewStep < reviewWrite, 'the review write must be narrated just before it runs');
});
