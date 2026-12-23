/**
 * The three client emails the console sends, in the Letterhead look, with the wording the owner
 * approved on 2026-12-23. They used to name the wrong town, give two different times for the
 * onboarding form, and put a long dash in a subject line.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// The builders are server-only, which loads only under the react-server condition.
const script = `
  const pick = (m) => ({ ...(m.default ?? {}), ...m });
  const { buildWelcomeEmail } = pick(await import('./src/lib/emails/welcome-onboarding.ts'));
  const { buildOnboardingReminderEmail } = pick(await import('./src/lib/emails/onboarding-reminder.ts'));
  const { buildTicketUpdateEmail } = pick(await import('./src/lib/emails/ticket-update.ts'));
  const ticket = { id: 't1', siteSlug: 'acme', accountEmail: 'pat@acme.test', subject: 'Hours <b>', status: 'open', messages: [{ author: 'operator', text: 'Done & live' }] };
  console.log(JSON.stringify({
    welcome: buildWelcomeEmail({ clientName: 'Acme & Sons', plan: 'starter' }),
    reminder: buildOnboardingReminderEmail({ signerName: 'Dana Whitfield', signerEmail: 'd@acme.test', sessionId: 's', brandName: 'Acme', plan: 'website' }),
    reply: buildTicketUpdateEmail(ticket, 'reply'),
    status: buildTicketUpdateEmail(ticket, 'status'),
  }));
`;
const emails = JSON.parse(
  execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', '--input-type=module', '-e', script], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim().split('\n').pop(),
);

test('every console email carries the same look and footer as the agency ones', () => {
  for (const [name, { html, text }] of Object.entries(emails)) {
    assert.match(html, /https:\/\/www\.juneaudigitaldesigns\.com\/email\/wordmark-light\.png/, name);
    assert.match(html, /Juneau Digital Designs LLC<br \/>/, name);
    assert.doesNotMatch(html + text, /Baton Rouge|#1a56db|undefined/, name);
  }
});

test('the onboarding form takes "about 10 minutes" in both emails, and the reminder subject has no long dash', () => {
  for (const part of ['html', 'text']) {
    assert.match(emails.welcome[part], /It takes about 10 minutes and gives us everything we need to build your site\./);
    assert.match(emails.reminder[part], /It takes about 10 minutes/);
    assert.doesNotMatch(emails.welcome[part] + emails.reminder[part], /five minutes|few minutes/);
  }
  assert.equal(emails.reminder.subject, "Don't forget to complete your website setup, Dana");
});

test('what a client typed is shown as text, never as markup', () => {
  assert.match(emails.welcome.html, /Acme &amp; Sons/);
  assert.match(emails.reply.html, /Hours &lt;b&gt;/);
  assert.match(emails.reply.html, /Done &amp; live/);
  assert.doesNotMatch(emails.status.html, /Done &amp; live/);
});
