// Cold email from a lead card (Xander, 2026-11-28). What each test holds:
//   - the blanks fill only from what the card really holds: never a placeholder name, never a
//     rating worked out from reviews, never a scanned fact the operator dismissed;
//   - a typo'd blank can't be saved, and a blank left empty can't be sent;
//   - his four templates and signature load word for word, his closing question in bold;
//   - the HTML and plain-text parts carry the same words, escape the lead's values, carry the
//     footer lines and no image but the monogram;
//   - the send checks refuse an opted-out address or domain, a template that says something untrue
//     about the lead, a Maine/Utah/California lead (unless set to warn and ticked), a missing footer
//     line, a changed address, today's limit and a too-quick follow-on;
//   - the message nodemailer builds carries the monogram inline and the flyer's exact bytes;
//   - the send route checks and claims before it sends, and nothing audited holds a subject, a body
//     or a full address; nothing here goes through Resend, whose policy bans cold outreach;
//   - a one-email-only attachment override (2026-11-30) is validated the same way the default flyer
//     is, satisfies the same "has a flyer" check, and never replaces the saved default;
//   - a signature saved before the signature link shipped is linked on every read, never touching
//     an already-linked line or wording the operator changed, and never written back as a side
//     effect of a read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { FIELDS, leadValues, websiteDomain, joinList } from '../src/lib/coldEmail/fields.ts';
import { blanksIn, fill, hasBlank, unknownBlanks } from '../src/lib/coldEmail/fill.ts';
import { renderEmail, paragraphs } from '../src/lib/coldEmail/render.ts';
import { fitsLead, isSuppressed, sendChecks } from '../src/lib/coldEmail/guards.ts';
import { parseSettings, parseSuppressionEntry, parseTemplate } from '../src/lib/coldEmail/input.ts';
import { AGENCY_URL, DEFAULT_SETTINGS, SEED_SIGNATURE, SEED_TEMPLATES, withAgencyLink } from '../src/lib/coldEmail/seed.ts';
import { buildMessage, LOGO_CID } from '../src/lib/coldEmail/message.ts';
import { MAX_BYTES, prepareAsset } from '../src/lib/coldEmail/assetValidate.ts';
import { fieldsFromForm, fieldsFromJson } from '../src/lib/coldEmail/sendFields.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const src = (p) => readFileSync(join(ROOT, p), 'utf8');

const lead = (over = {}) => ({
  id: 'lead-1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Mike Alvarez', businessName: 'Lakeside Lawn Co.',
  phone: '3525550148', email: 'mike@lakesidelawnco.com', planInterest: null, activity: [],
  mainTown: 'Clermont, FL', trades: [{ kind: 'vertical', id: 'lawn-care' }],
  personalNote: 'Saw the paver patio you finished in Clermont.',
  ...over,
});
const READY = { ...DEFAULT_SETTINGS, postalAddress: 'PO Box 1, Orlando, FL 32801', optOutLine: 'Reply unsubscribe to stop.', adLine: 'This is an advertisement.' };
const NOW = new Date(2026, 10, 28, 15, 0).getTime();

const facts = (over = {}) => {
  const l = over.lead ?? lead();
  const t = SEED_TEMPLATES[0];
  const values = leadValues(l);
  return {
    lead: l, to: l.email ?? '', subject: fill(t.subject, values).text, body: fill(t.body, values).text, fit: t.fit,
    settings: READY, hasFlyer: true, smtpReady: true, suppressed: false, mx: true, sentToday: 0, lastSentAt: null,
    lastToLeadAt: null, overrideRestricted: false, now: NOW, ...over,
  };
};
const check = (r, id) => r.checks.find((c) => c.id === id);

// ── Fields ──────────────────────────────────────────────────────────────────

test('a hand-made card still called "New lead" has no first name to fill', () => {
  assert.equal(leadValues(lead({ name: 'New lead' })).firstName, null);
  assert.equal(leadValues(lead()).firstName, 'Mike');
  assert.equal(leadValues(lead()).contactName, 'Mike Alvarez');
});

test('the Google rating is only what was typed, never worked out from typed reviews', () => {
  const reviews = [{ id: 'r', q: 'Great', a: 'A', stars: 5, source: 'google', verbatim: true }];
  assert.equal(leadValues(lead({ reviews })).googleRating, null);
  assert.equal(leadValues(lead({ googleRating: 4.7, googleReviewCount: 41 })).googleRating, '4.7');
  assert.equal(leadValues(lead({ googleRating: 4.7, googleReviewCount: 41 })).googleReviewCount, '41');
});

test('a scanned fact the operator dismissed never fills a blank', () => {
  const scan = { at: 1, url: 'https://x.com', pages: [], facts: { tagline: { value: 'Best lawns', sourceUrl: 'https://x.com' } }, serviceTowns: [], services: [], photosChecked: 0 };
  assert.equal(leadValues(lead({ scan })).tagline, 'Best lawns');
  assert.equal(leadValues(lead({ scan, scanDismissed: ['fact:tagline'] })).tagline, null);
});

test('trades, lists and the website read the way a sentence needs them', () => {
  const v = leadValues(lead({ trades: [{ kind: 'vertical', id: 'lawn-care' }, { kind: 'custom', label: 'Irrigation' }], websiteUrl: 'https://www.lakesidelawn.com/' }));
  assert.equal(v.trade, 'Lawn Care');
  assert.equal(v.trades, 'Lawn Care and Irrigation');
  assert.equal(v.websiteDomain, 'lakesidelawn.com');
  assert.equal(websiteDomain('http://www.a.com/about/'), 'a.com/about');
  assert.equal(joinList(['A', 'B', 'C']), 'A, B and C');
  assert.equal(new Set(FIELDS.map((f) => f.key)).size, FIELDS.length, 'field keys are unique');
});

// ── Blanks ──────────────────────────────────────────────────────────────────

test('a misspelled blank is caught, and a template with one is refused', () => {
  assert.deepEqual(unknownBlanks('Hi {{bussinessName}}'), ['bussinessName']);
  assert.deepEqual(unknownBlanks('Hi {{businessName'), ['{{businessName']);
  const r = parseTemplate({ name: 'X', fit: 'any', subject: 'Hi {{businessName}}', body: 'Hello {{frstName}}' });
  assert.equal(r.ok, false);
  assert.match(r.error, /frstName/);
});

test('a blank the lead can’t fill is left visible and listed, never guessed', () => {
  const r = fill('Hi {{firstName}}, about {{websiteObservations}}', leadValues(lead()));
  assert.equal(r.text, 'Hi Mike, about {{websiteObservations}}');
  assert.deepEqual(r.missing, ['websiteObservations']);
  assert.equal(hasBlank(r.text), true);
});

// ── Xander's templates ──────────────────────────────────────────────────────

test('his four templates load word for word, with only known blanks and the bold question', () => {
  assert.deepEqual(SEED_TEMPLATES.map((t) => t.name), ['No website', 'Website needs improvement', 'Voicemail full', 'Left a voicemail, no website']);
  for (const t of SEED_TEMPLATES) {
    assert.equal(parseTemplate(t).ok, true, `${t.name} saves`);
    assert.match(t.body, /^Hi \{\{firstName\}\},\n\n/);
    assert.match(t.body, /\n\nRegards,$/);
    assert.match(t.body, /I've attached a flyer with a quick look at what we offer\. \*\*Would you be open to seeing (a mockup|what we could improve)\?\*\*/);
  }
  assert.equal(SEED_TEMPLATES[0].subject, "I am looking at {{businessName}}'s online presence");
  assert.equal(SEED_TEMPLATES[1].subject, "A few ideas for {{businessName}}'s website");
  assert.equal(SEED_TEMPLATES[2].subject, 'A quick follow-up about {{businessName}}');
  assert.equal(SEED_TEMPLATES[3].subject, 'Following up on my call to {{businessName}}');
  assert.ok(SEED_TEMPLATES[1].body.includes('I was looking at your [website]({{websiteUrl}}) and noticed a few things that could be improved. {{websiteObservations}} These things can make it harder'));
  assert.ok(SEED_TEMPLATES[3].body.includes('business automations including AI receptionists that help handle missed calls, capture lead information, and notify you when a potential customer reaches out.'));
  // "Voicemail full" keeps its empty P.S. exactly as he sent it.
  assert.ok(SEED_TEMPLATES[2].body.includes('\n\nP.S.\n\nRegards,'));
  assert.deepEqual(SEED_TEMPLATES.map((t) => t.fit), ['no-website', 'has-website', 'any', 'no-website']);
});

test('his signature is word for word, and the footer lines start empty: his words, still to come', () => {
  assert.equal(SEED_SIGNATURE, 'Xander Juneau\nOwner | Founder\n[Juneau Digital Designs](https://juneaudigitaldesigns.com)\n☎️ (407) 984-7493\n✉️ xander.juneau@juneaudigitaldesigns.com');
  assert.equal(DEFAULT_SETTINGS.fromEmail, 'xander.juneau@juneaudigitaldesigns.com');
  assert.equal(DEFAULT_SETTINGS.postalAddress, '');
  assert.equal(DEFAULT_SETTINGS.optOutLine, '');
  assert.equal(DEFAULT_SETTINGS.adLine, '');
});

// ── Rendering ───────────────────────────────────────────────────────────────

// A `[text](url)` link's url is a word in the plain-text part ("text (url)") but lives inside the
// stripped <a> tag's own attribute in HTML, so it is never one of HTML's words either way: dropped
// from both sides here, rather than claiming the two parts carry the very same words when one of
// them is, on purpose, a link's visible text and the other is that link's visible text and its url.
const words = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\*\*/g, '').split(/\s+/).filter(Boolean).filter((w) => !/^\(?https?:\/\//.test(w));

test('the HTML and plain-text parts carry the same words, the footer lines included', () => {
  const body = fill(SEED_TEMPLATES[0].body, leadValues(lead())).text;
  const r = renderEmail({ body, signature: READY.signature, footer: [READY.adLine, READY.optOutLine, READY.postalAddress], logo: { cid: 'c', width: 76, height: 44 } });
  const htmlBody = r.html.slice(r.html.indexOf('<body'));
  assert.deepEqual(words(htmlBody), words(r.text));
  for (const line of [READY.adLine, READY.optOutLine, READY.postalAddress, 'Owner | Founder']) assert.ok(r.text.includes(line), line);
  assert.ok(r.html.includes('<strong>Would you be open to seeing a mockup?</strong>'));
  assert.ok(!r.text.includes('**'));
});

test('a lead’s value is escaped in HTML and left as typed in the text part', () => {
  const r = renderEmail({ body: 'Hi <b>Joe</b> & "Sons"', signature: 'X', footer: [] });
  assert.ok(r.html.includes('Hi &lt;b&gt;Joe&lt;/b&gt; &amp; &quot;Sons&quot;'));
  assert.ok(r.text.startsWith('Hi <b>Joe</b> & "Sons"'));
});

test('no image but the monogram, no tracking: the only <img> is the cid one', () => {
  const r = renderEmail({ body: 'Hello', signature: 'A\nB', footer: ['x'], logo: { cid: 'logo-1', width: 76, height: 44 } });
  const imgs = r.html.match(/<img [^>]*>/g) ?? [];
  assert.equal(imgs.length, 1);
  assert.match(imgs[0], /src="cid:logo-1"/);
  assert.ok(!/https?:\/\/[^"]*\.(png|gif)|pixel|track/i.test(r.html));
  assert.equal(renderEmail({ body: 'Hello', signature: 'A', footer: [] }).html.match(/<img/g), null);
});

test('the P.S. gets its own space, and runs of blank lines are one paragraph break', () => {
  assert.deepEqual(paragraphs('A\n\n\n\n     P.S. B\n\nC'), [['A'], ['P.S. B'], ['C']]);
  const r = renderEmail({ body: 'A\n\nP.S. B', signature: '', footer: [] });
  assert.ok(r.html.includes('<p style="margin:18px 0 14px;">P.S. B</p>'));
});

test('[text](url) links the word, in both the body and the signature (2026-11-29)', () => {
  const r = renderEmail({ body: 'I was looking at your [website](https://lakesidelawnco.com/) and noticed', signature: 'A\n[Juneau Digital Designs](https://juneaudigitaldesigns.com)\nB', footer: [] });
  assert.ok(r.html.includes('I was looking at your <a href="https://lakesidelawnco.com/" style="color:#1a56db;">website</a> and noticed'));
  assert.ok(r.text.includes('I was looking at your website (https://lakesidelawnco.com/) and noticed'));
  assert.ok(r.html.includes('<a href="https://juneaudigitaldesigns.com" style="color:#1a56db;">Juneau Digital Designs</a>'));
  assert.ok(r.text.includes('Juneau Digital Designs (https://juneaudigitaldesigns.com)'));
  // The link's own url is consumed into the href; it must not also show up as a second, bare-linked copy.
  assert.equal((r.html.match(/<a /g) ?? []).length, 2);
  assert.ok(!r.html.includes('[website]'), 'no leftover brackets once the url is known');
});

test('a link whose url is still an unfilled blank is left exactly as written', () => {
  const r = renderEmail({ body: 'See my [website]({{websiteUrl}}) here', signature: '', footer: [] });
  assert.ok(r.html.includes('[website]({{websiteUrl}})'), 'left literal, so the usual blank-highlighting still finds {{websiteUrl}}');
  assert.ok(!r.html.includes('<a href="{{websiteUrl}}"'));
  assert.ok(r.text.includes('[website]({{websiteUrl}})'));
});

test('a markdown link and a bare URL on the same line each render once, never nested', () => {
  const r = renderEmail({ body: 'Visit [our site](https://a.example/x) or https://b.example/y directly', signature: '', footer: [] });
  assert.equal((r.html.match(/<a /g) ?? []).length, 2);
  assert.ok(r.html.includes('<a href="https://a.example/x" style="color:#1a56db;">our site</a>'));
  assert.ok(r.html.includes('<a href="https://b.example/y" style="color:#1a56db;">https://b.example/y</a>'));
  assert.ok(!/<a [^>]*<a /.test(r.html), 'no anchor nested inside another');
});

test('the production "Website needs improvement" body links the lead’s real site', () => {
  const l = lead({ websiteUrl: 'https://lakesidelawnco.com', websiteObservations: 'The site is hard to use on a phone.' });
  const fr = fill(SEED_TEMPLATES[1].body, leadValues(l));
  assert.deepEqual(fr.missing, []);
  const r = renderEmail({ body: fr.text, signature: READY.signature, footer: ['x'] });
  assert.ok(r.html.includes('I was looking at your <a href="https://lakesidelawnco.com" style="color:#1a56db;">website</a> and noticed'));
  assert.ok(r.text.includes('I was looking at your website (https://lakesidelawnco.com) and noticed'));
});

// ── Send checks ─────────────────────────────────────────────────────────────

test('a ready email passes every blocking check', () => {
  const r = sendChecks(facts());
  assert.equal(r.ok, true, JSON.stringify(r.checks.filter((c) => !c.ok)));
});

test('an opted-out address, or its whole domain, stops the send', () => {
  assert.equal(isSuppressed('Mike@LakesideLawnCo.com ', ['mike@lakesidelawnco.com']), true);
  assert.equal(isSuppressed('owner@lakesidelawnco.com', ['@lakesidelawnco.com']), true);
  assert.equal(isSuppressed('owner@other.com', ['@lakesidelawnco.com']), false);
  const r = sendChecks(facts({ suppressed: true }));
  assert.equal(r.ok, false);
  assert.equal(check(r, 'optout').ok, false);
});

test('a template that says something untrue about the lead is refused', () => {
  assert.equal(fitsLead('no-website', { websiteUrl: 'https://x.com' }), false);
  assert.equal(fitsLead('has-website', { websiteUrl: '' }), false);
  const r = sendChecks(facts({ lead: lead({ websiteUrl: 'https://lakesidelawn.com' }) }));
  assert.equal(check(r, 'fit').ok, false);
  assert.equal(r.ok, false);
});

test('Maine, Utah or California: blocked, or sent only when set to warn and ticked', () => {
  const me = lead({ mainTown: 'Bangor, ME' });
  assert.equal(sendChecks(facts({ lead: me })).ok, false);
  assert.equal(sendChecks(facts({ lead: me, overrideRestricted: true })).ok, false, 'block ignores the tick');
  const warn = { ...READY, restrictedStates: 'warn' };
  assert.equal(sendChecks(facts({ lead: me, settings: warn })).ok, false);
  assert.equal(sendChecks(facts({ lead: me, settings: warn, overrideRestricted: true })).ok, true);
});

test('nothing sends while a footer line, the flyer or the Zoho password is missing', () => {
  for (const k of ['postalAddress', 'optOutLine', 'adLine']) {
    const r = sendChecks(facts({ settings: { ...READY, [k]: '  ' } }));
    assert.equal(check(r, 'footer').ok, false, k);
    assert.equal(r.ok, false, k);
  }
  assert.equal(sendChecks(facts({ settings: DEFAULT_SETTINGS })).ok, false, 'the shipped defaults never send');
  assert.equal(sendChecks(facts({ hasFlyer: false })).ok, false);
  assert.equal(sendChecks(facts({ smtpReady: false })).ok, false);
});

test('a blank left in the subject or body, or a changed address, stops the send', () => {
  assert.equal(check(sendChecks(facts({ body: 'Hi {{firstName}}' })), 'blanks').ok, false);
  assert.equal(check(sendChecks(facts({ subject: 'About {{businessName}}' })), 'blanks').ok, false);
  assert.equal(check(sendChecks(facts({ to: 'other@lakesidelawnco.com' })), 'address').ok, false);
  assert.equal(check(sendChecks(facts({ mx: false })), 'address').ok, false);
  assert.equal(check(sendChecks(facts({ mx: null })), 'address').ok, false);
  assert.equal(check(sendChecks(facts({ lead: lead({ email: null }), to: '' })), 'address').ok, false);
});

test('today’s limit and the gap between emails hold', () => {
  assert.equal(sendChecks(facts({ sentToday: 5 })).ok, false);
  assert.equal(sendChecks(facts({ sentToday: 4 })).ok, true);
  assert.equal(sendChecks(facts({ sentToday: 1, lastSentAt: NOW - 60_000 })).ok, false);
  assert.equal(sendChecks(facts({ sentToday: 1, lastSentAt: NOW - 3 * 60_000 })).ok, true);
});

test('a repeat within the window and an empty P.S. warn but don’t block', () => {
  const r = sendChecks(facts({ lastToLeadAt: NOW - 3 * 86_400_000 }));
  assert.equal(check(r, 'repeat').ok, false);
  assert.equal(check(r, 'repeat').blocking, false);
  assert.equal(r.ok, true);
  const t = SEED_TEMPLATES[2];
  const ps = sendChecks(facts({ fit: t.fit, subject: fill(t.subject, leadValues(lead())).text, body: fill(t.body, leadValues(lead())).text }));
  assert.equal(check(ps, 'ps').blocking, false);
  assert.equal(ps.ok, true);
});

// ── The message ─────────────────────────────────────────────────────────────

test('nodemailer builds the monogram inline and the flyer with its exact bytes', async () => {
  const flyerBytes = readFileSync(join(ROOT, 'data/cold-email/flyer.png'));
  const logoBytes = readFileSync(join(ROOT, 'data/cold-email/logo.png'));
  const meta = (kind, bytes, name) => ({ kind, name, size: bytes.length, mime: 'image/png', width: 152, height: 88, sha256: 'x', updatedAt: 0, builtIn: true });
  const msg = buildMessage({
    settings: READY, to: 'mike@lakesidelawnco.com', subject: 'Hello', body: 'Hi Mike,\n\n**Bold?**\n\nRegards,',
    flyer: { meta: meta('flyer', flyerBytes, 'flyer.png'), bytes: flyerBytes },
    logo: { meta: meta('logo', logoBytes, 'jdd-monogram.png'), bytes: logoBytes },
  });
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
  const info = await transport.sendMail(msg);
  // Headers unfolded: nodemailer wraps a long one onto an indented second line.
  const raw = info.message.toString('utf8').replace(/\n[ \t]+/g, ' ');
  assert.match(raw, /^From: Xander Juneau <xander\.juneau@juneaudigitaldesigns\.com>$/m);
  assert.match(raw, /^Reply-To: xander\.juneau@juneaudigitaldesigns\.com$/m);
  assert.match(raw, /^List-Unsubscribe: <mailto:xander\.juneau@juneaudigitaldesigns\.com\?subject=unsubscribe>$/m);
  assert.match(raw, new RegExp(`^Content-ID: <${LOGO_CID.replace(/\./g, '\\.')}>$`, 'm'));
  assert.ok(msg.html.includes(`cid:${LOGO_CID}`));
  assert.match(raw, /Content-Disposition: attachment; filename=flyer\.png/);
  const b64 = flyerBytes.toString('base64');
  const flat = raw.replace(/\r?\n/g, '');
  assert.ok(flat.includes(b64), 'the flyer goes out byte for byte');
  assert.match(raw, /multipart\/alternative/);
});

// ── Inputs ──────────────────────────────────────────────────────────────────

test('settings and opt-out entries are checked before they’re stored', () => {
  assert.equal(parseSettings({ dailyCap: 0 }, DEFAULT_SETTINGS).ok, false);
  assert.equal(parseSettings({ dailyCap: '12' }, DEFAULT_SETTINGS).value.dailyCap, 12);
  assert.equal(parseSettings({ fromEmail: 'nope' }, DEFAULT_SETTINGS).ok, false);
  assert.equal(parseSettings({ restrictedStates: 'maybe' }, DEFAULT_SETTINGS).ok, false);
  const kept = parseSettings({ adLine: '  Ad.  ' }, DEFAULT_SETTINGS).value;
  assert.equal(kept.adLine, 'Ad.');
  assert.equal(kept.signature, SEED_SIGNATURE, 'keys not sent are left alone');
  assert.equal(parseSuppressionEntry(' Mike@X.com '), 'mike@x.com');
  assert.equal(parseSuppressionEntry('@x.com'), '@x.com');
  assert.equal(parseSuppressionEntry('mike'), null);
});

test('the two card notes save, clear, and stay out of the trail', () => {
  const existing = lead({ personalNote: undefined });
  const r = parseSalesFields({ personalNote: '  Saw your truck at the Clermont job.  ', websiteObservations: null }, existing);
  assert.equal(r.ok, true);
  assert.equal(r.patch.personalNote, 'Saw your truck at the Clermont job.');
  assert.equal(r.patch.websiteObservations, undefined, 'clearing an empty note changes nothing');
  assert.deepEqual(r.activity.map((a) => a.text), ['Something personal (P.S.) updated']);
  assert.ok(!JSON.stringify(r.activity).includes('truck'));
  const cleared = parseSalesFields({ personalNote: '' }, lead());
  assert.equal(cleared.patch.personalNote, '');
  assert.equal(parseSalesFields({ personalNote: 'x'.repeat(1001) }, lead()).ok, false);
});

// ── The routes (read as source: they are server-only) ───────────────────────

test('the send route checks, then claims, then sends, and records after', () => {
  const s = src('src/app/api/coldmail/send/route.ts');
  const at = (needle) => { const i = s.indexOf(needle); assert.ok(i > 0, needle); return i; };
  assert.ok(at('sendChecks(') < at('claimSend(key)'));
  assert.ok(at('claimSend(key)') < at('await sendMessage('));
  assert.ok(at('await sendMessage(') < at('recordSend('));
  assert.ok(s.includes("if (!ok) return NextResponse.json({ error: 'Not sent."));
});

test('nothing audited carries a subject, a body, a full address or the password', () => {
  for (const f of readdirSync(join(ROOT, 'src/app/api/coldmail'), { recursive: true }).filter((f) => String(f).endsWith('route.ts'))) {
    const s = src(join('src/app/api/coldmail', String(f)));
    for (const m of s.matchAll(/appendAudit\(\{[\s\S]*?\}\);/g)) {
      // The summaries are fixed words; the address only ever goes in through its domain.
      const block = m[0]
        .replace(/\/\/[^\n]*/g, '')
        // Allowed: the domain of an address, the NAMES of the settings changed (never their words),
        // and the archive flag.
        .replace(/emailDomain\(ctx\.to\)|domainOf\(entry\)|entry\.startsWith\('@'\)|body\.archived|Object\.keys\(\(body \?\? \{\}\) as Record<string, unknown>\)/g, 'ALLOWED')
        // Fixed words (the summaries, the action names) are not data.
        .replace(/'[^'\n]*'/g, "''");
      assert.ok(!/\bsubject\b|\bbody\b|\btext\b|ctx\.to\b|\bto\b|\bentry\b|SMTP_PASS|settings\./.test(block), `${f}: ${block}`);
    }
  }
});

test('cold email never goes through Resend', () => {
  for (const f of readdirSync(join(ROOT, 'src/lib/coldEmail'))) assert.ok(!/from 'resend'|getResend/.test(src(join('src/lib/coldEmail', f))), f);
  assert.ok(!/resend/i.test(src('src/app/api/coldmail/send/route.ts')));
});

// ── One-email-only attachment override (2026-11-30) ─────────────────────────

test('prepareAsset validates a real file the same way for an override as for the saved default', async () => {
  const flyerBytes = readFileSync(join(ROOT, 'data/cold-email/flyer.png'));
  const r = await prepareAsset('flyer', flyerBytes, 'my-flyer-v2.png');
  assert.equal(r.ok, true);
  assert.equal(r.meta.mime, 'image/png');
  assert.equal(r.meta.size, flyerBytes.length);
  assert.equal(r.meta.width, 600);
  assert.equal(r.meta.height, 1312);
  assert.equal(r.meta.builtIn, false);
  assert.equal(r.meta.name, 'my-flyer-v2.png');
  assert.ok(Buffer.isBuffer(r.bytes) && r.bytes.equals(flyerBytes));
});

test('prepareAsset refuses a flyer that isn’t a PNG, JPEG or PDF, or is over the size limit', async () => {
  assert.equal((await prepareAsset('flyer', Buffer.from('not a real file'), 'x.png')).error, 'type');
  const tooBig = Buffer.alloc(MAX_BYTES.flyer + 1);
  assert.equal((await prepareAsset('flyer', tooBig, 'x.png')).error, 'size');
});

test('the JSON and the multipart form give the same fields back', () => {
  const json = fieldsFromJson({
    leadId: 'lead-1', templateId: 'tpl-1', templateVersion: 3, to: 'mike@lakesidelawnco.com',
    subject: 'Hi', body: 'Hello', idempotencyKey: 'k1',
    notes: { personalNote: 'Saw the truck' }, overrideRestricted: true, moveToContacted: false,
  });
  const form = new FormData();
  form.set('leadId', 'lead-1');
  form.set('templateId', 'tpl-1');
  form.set('templateVersion', '3');
  form.set('to', 'mike@lakesidelawnco.com');
  form.set('subject', 'Hi');
  form.set('body', 'Hello');
  form.set('idempotencyKey', 'k1');
  form.set('notes', JSON.stringify({ personalNote: 'Saw the truck' }));
  form.set('overrideRestricted', 'true');
  form.set('moveToContacted', 'false');
  assert.deepEqual(fieldsFromForm(form), json);
});

test('a malformed notes field never throws; it is just read as no notes', () => {
  const form = new FormData();
  form.set('notes', '{not json');
  assert.deepEqual(fieldsFromForm(form).notes, {});
  const formMissing = new FormData();
  assert.deepEqual(fieldsFromForm(formMissing).notes, {});
});

test('the send route checks "has a flyer" against the override, falling back to the saved default', () => {
  const routeSrc = src('src/app/api/coldmail/send/route.ts');
  // The override is read before the checklist runs, and only ever falls back to the default when
  // there is no override — never the other way around.
  assert.match(routeSrc, /const flyer = flyerOverride \? \{ meta: flyerOverride\.meta, bytes: flyerOverride\.bytes \} : readAsset\('flyer'\);/);
  assert.match(routeSrc, /hasFlyer: Boolean\(flyer\)/);
  // sendMessage gets whichever flyer was chosen, not a second, separate readAsset('flyer') call.
  const sendMessageCall = routeSrc.slice(routeSrc.indexOf('const outcome = await sendMessage('));
  assert.ok(sendMessageCall.slice(0, sendMessageCall.indexOf(')')).includes('flyer,'));
  assert.ok(!sendMessageCall.slice(0, sendMessageCall.indexOf(')')).includes("readAsset('flyer')"));
});

test('a bad override file refuses the send before any check or lookup runs, and names why', () => {
  const routeSrc = src('src/app/api/coldmail/send/route.ts');
  const at = (needle) => { const i = routeSrc.indexOf(needle); assert.ok(i > 0, needle); return i; };
  assert.ok(at('if (!flyerOverride.ok)') < at('await getLead(leadId)'));
  assert.match(routeSrc, /That file is too big\.|Use a PNG, JPEG or PDF\./);
});

test('a custom attachment is noted in the audit log as a flag only, never a name or its bytes', () => {
  const block = src('src/app/api/coldmail/send/route.ts');
  const auditCall = block.slice(block.indexOf('appendAudit({'), block.indexOf("if (!outcome.ok)"));
  assert.match(auditCall, /customAttachment: true/);
  assert.ok(!/flyerOverride\.meta\.name|fileName/.test(auditCall));
});

// ── Signature-link bug fix (2026-11-30) ──────────────────────────────────────
// Settings are seeded once (store.ts's SET NX); a signature saved before the 2026-11-29 link
// shipped kept the old plain line forever. withAgencyLink is the self-healing fix getSettings
// runs on every read (readLead, in leadQueue.ts, normalizes an old lead's stage the same way).

test('withAgencyLink links a signature saved before the markdown line shipped', () => {
  const old = 'Xander Juneau\nOwner | Founder\nJuneau Digital Designs\n☎️ (407) 984-7493\n✉️ xander.juneau@juneaudigitaldesigns.com';
  const fixed = withAgencyLink(old);
  assert.equal(fixed, SEED_SIGNATURE);
  assert.ok(fixed.includes(`[Juneau Digital Designs](${AGENCY_URL})`));
});

test('withAgencyLink is idempotent and never touches a line the operator worded differently', () => {
  assert.equal(withAgencyLink(SEED_SIGNATURE), SEED_SIGNATURE); // already linked: unchanged
  const customized = 'Xander Juneau\nJuneau Digital Designs LLC\nCell: 555-0100'; // his own wording
  assert.equal(withAgencyLink(customized), customized);
  assert.equal(withAgencyLink(''), '');
});

test('a real render of the fixed signature shows the <a> in HTML and "(url)" in plain text', () => {
  const old = 'Xander Juneau\nOwner | Founder\nJuneau Digital Designs\n☎️ (407) 984-7493';
  const r = renderEmail({ body: 'Hi', signature: withAgencyLink(old), footer: [] });
  assert.ok(r.html.includes(`<a href="${AGENCY_URL}" style="color:#1a56db;">Juneau Digital Designs</a>`));
  assert.ok(r.text.includes(`Juneau Digital Designs (${AGENCY_URL})`));
});

test('getSettings runs every signature it returns through withAgencyLink before anything else sees it', () => {
  const storeSrc = src('src/lib/coldEmail/store.ts');
  assert.match(storeSrc, /signature: withAgencyLink\(merged\.signature\)/);
  // Not written back on a plain read — the same discipline readLead (leadQueue.ts) follows.
  const fn = storeSrc.slice(storeSrc.indexOf('export async function getSettings'), storeSrc.indexOf('export async function putSettings'));
  assert.ok(!/redis\(\)\.set/.test(fn));
});
