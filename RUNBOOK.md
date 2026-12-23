# JDD runbook

How to run Juneau Digital Designs' client systems day to day. Rewritten 2026-12-23: the old version
mixed current steps with retired ones. Why things work the way they do is in `CLAUDE.md`.

- **A.** One-time setup
- **B.** Build a client's site
- **C.** Provision it
- **D.** Check it before the client uses it
- **E.** Go live
- **F.** Everyday changes
- **G.** When something is wrong
- **H.** When a client leaves
- **I.** Turning the test phase off

**The two places you work.** The console on your PC (`http://localhost:3040`) runs everything about
clients. The agency site (`juneaudigitaldesigns.com`, repo `juneau-digital-designs`) holds the sales
pages, sign-up, billing and the client portal, and does the background work: alarms, owner texts,
AI callbacks.

**To start the console:** `npm run console` in `jdd-ops`. It answers on this PC only. Never start it
with `-H 0.0.0.0`: it has no login. After console changes are merged, pull, rebuild and restart it.
Don't run `npm ci` in the main console folder while it is running; if you did, `npm install` repairs it.

---

## A. One-time setup

The console's **Setup** page walks through this with links. In short:

1. **`jdd-ops/.env`**: copy `.env.example`, fill it in, then `npm install`. Every variable is explained
   in that file. What each group is for:

   | Group | What stops working without it |
   |---|---|
   | `ANTHROPIC_API_KEY` | Writing the receptionist's instructions |
   | `RETELL_*` | Any receptionist |
   | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Buying numbers and routing calls |
   | `TWILIO_MESSAGING_SERVICE_SID`, `TWILIO_NOTIFICATION_NUMBER` | Texts to business owners |
   | `AIRTABLE_*` | Call logs |
   | `MAKE_API_KEY`, `MAKE_POST_CALL_MASTER_*` | Writing finished calls to the call log |
   | `GITHUB_*`, `VERCEL_*` | Creating and deploying client sites |
   | `CLERK_SECRET_KEY`, `UPSTASH_REDIS_REST_*` | Linking the client's portal account |
   | `CLOUDFLARE_*`, `CLIENT_TURNSTILE_SITE_KEY` | The human check on lead forms, and with it AI callbacks |
   | `GOOGLE_*` | Search Console (then run `npm run google-sign-in` once) |

2. **Vercel's GitHub app**, installed on `GITHUB_ORG` for **all repositories**. Without it, creating a
   client's project fails with a 403.
3. **The master call-log scenario in Make.** It exists; onboard.js copies it for each client and never
   changes it. Leave it switched off. After any change to it, run `npm run verify-post-call`.
4. **The agency site's own settings** live on its Vercel project, not here. Its background jobs need
   `CRON_SECRET`, and its alarm emails need `RESEND_API_KEY` and `QUOTE_TO_EMAIL`.
5. **The commit check**: `npm run setup-hooks`, once per copy of this repo.

Rules that never change:
- Numbers are **local only, never toll-free**. A toll-free number can't join the approved texting campaign.
- Never import a client's number into Retell or set up a Retell trunk. It would skip the owner's phone.
- Never point a client at a master Airtable base or Make scenario. Their calls would land in someone
  else's log.

---

## B. Build a client's site

1. Console → **New client** (the close wizard), or promote a lead's mockup from **Leads**.
2. Compose the site on the client's **Build** tab, then **Export**. It writes `clients/{slug}/repo` and
   proves the site builds.
3. Two files now drive everything after: `clients/{slug}/site.ts` (what they told us) and
   `clients/{slug}/repo/` (their site).

Search findings never stop an export. They are warnings.

By hand, without the console: `npm run new-client -- --slug {slug}`, fill in `site.ts`, then
`npm run hydrate -- --slug {slug}`.

---

## C. Provision it

From the client's onboarding page in the console, or:

```
npm run onboard -- --schema clients/{slug}/site.ts --dry-run    # preview, nothing is created
npm run onboard -- --schema clients/{slug}/site.ts
```

Any plan with a receptionist must say how it is reached: `--receptionist forwarded` (their existing
number forwards to ours) or `--receptionist published` (the site shows ours). The Starter plan needs
no flag.

| Step | What it does | Starter | Pro, Growth, Enterprise |
|---|---|---|---|
| 1 | Checks the intake and every login. Stops before anything is bought | ✓ | ✓ |
| 2 | Creates the client's empty GitHub repo | ✓ | ✓ |
| 3 | Writes the site content, form and call routes, privacy page | ✓ | ✓ |
| 4 | Writes `clients/{slug}/.env.local` | ✓ | ✓ |
| 5 | Builds the site | ✓ | ✓ |
| 6 | Writes the receptionist's instructions | | ✓ |
| 7 | Creates the receptionist | | ✓ |
| 8 | Buys the number, creates the call log and its Make copy, runs the correctness checks | | ✓ |
| 8 | Pushes the site to GitHub | ✓ | ✓ |
| 9 | Sends the settings to Vercel and makes a preview | ✓ | ✓ |
| 10 | Links the client's portal account | ✓ | ✓ |

- **It is safe to run again.** It reuses whatever it already made. If a step says `FAIL`, fix the cause
  and re-run.
- **Enterprise** repeats this per site. The sites share one call log, with a `Site` column.
- **Free trials** wait for the trial's billing to start before anything is bought. If Stripe failed,
  the close's Done step has **Start trial billing**.

---

## D. Check it before the client uses it

1. **Site:** open the preview on a phone and a computer. Send a test lead and find it in the portal inbox.
2. **Analytics:** Vercel → the project → Analytics → Enable. Vercel has no way to do this for you.
   Then `npm run audit-analytics`.
3. **Receptionist** (Pro and up). Read `clients/{slug}/agent-prompt.txt`, then:
   - call the number and let the owner's phone ring out: the receptionist should answer;
   - give a name, number, address and problem: within a minute the call is in the portal inbox;
   - on Growth and Enterprise, send the form with the call box ticked: it should ring you back.
4. **Read-only checks**, all safe at any time:

   ```
   npm run verify-agents -- --slug {slug}
   npm run verify-make
   npm run verify-post-call
   ```

**How a call travels.** The customer dials our number. Our site rings the owner for
`CLIENT_FORWARD_RING_SECONDS` (default **15**, allowed 5 to 20). No answer: the receptionist takes it.
Never raise it past 20. The owner's own voicemail would answer first and the receptionist never would.

**The call backup.** Two things ring the owner for 45 seconds instead when the receptionist can't
answer: our site, when Retell is down or full, and Twilio, when the client's site itself is down.
A call taken that way isn't in the call log. onboard.js sets both. For an older number:

```
node scripts/call-backup.js --slug {slug}            # preview
node scripts/call-backup.js --slug {slug} --write
```

---

## E. Go live

1. **Deploy** from the client's Build tab. The first deploy also sets up Search Console by itself.
2. **Domain:** `/manage` → the client → **Domain**. Always attach it there, not in Vercel: the console
   also adds it to the form's human check. Without that, forms on the new address get no AI callback.
3. **Portal:** the client signs in at `juneaudigitaldesigns.com/portal`. There is no invitation to send;
   the account was made when they filled in the onboarding form.
4. **Forwarded clients** turn on call forwarding with their own phone company. Call their old number to
   check it.
5. **Texting customers** (Growth, Enterprise): `/manage` → **Messaging & A2P**. Carriers take about
   three weeks to approve it, and until then the portal says so.

---

## F. Everyday changes

| You want to… | Do this |
|---|---|
| Change words, photos or sections | Client's Build tab → Deploy |
| Change a setting (ring time, the owner's number) | `/manage` → **Environment**, which also redeploys. Or `npm run sync-env -- --slug {slug}` |
| Change what the receptionist says | `/manage` → **Voice agent**. Or edit `agent-prompt.txt`, then `npm run update-prompt -- --slug {slug}` |
| Write its instructions again from scratch | `npm run regenerate-prompt -- --slug {slug}`, read them, then `update-prompt` |
| Have the receptionist say it is an AI | `/manage` → **Voice agent** |
| Give an older receptionist one missing setting | `update-prompt` with `--voicemail-only`, `--signed-recordings-only`, `--retention-only` or `--one-event-only` |
| Bring a client's Make copy up to the master | `npm run repatch-post-call -- --slug {slug}` previews; add `--write` |
| Add a missing call-log column | `npm run repair-call-log -- --slug {slug}` previews; add `--write` |
| Move a client to a bigger plan | They upgrade in the portal, or change the plan in the intake and re-run onboard.js |
| Move a client to a smaller plan | `/manage` → **Overview**. It runs at the end of the month they paid for |
| Fix a portal account | `/manage` → **Portal**, or `npm run repair-portal` (reports only, until `--apply`) |
| Compare Stripe with what the portal shows | `npm run audit-billing` |

Never change a client's Make copy, number or receptionist in the vendor's own dashboard if the console
can do it. The console checks the result and records it.

---

## G. When something is wrong

**Emails that start with `[JDD]` are alarms from the agency site.** Each says what happened and what to
do. The ones that need you the same day:

| Email says | First thing to check |
|---|---|
| A client site is down | Open it. Then its last deploy in Vercel, then `vercel-status.com` |
| Calls are missing from a call log | The client's scenario in Make: is it switched on, and does its History show errors? |
| Missed calls aren't being checked | Retell and Airtable keys on the agency's Vercel project |
| AI callbacks are failing | Retell's status, then the Twilio balance |
| An owner's text didn't arrive | The reason in the email. Wrong or blocked numbers are the usual one |
| The form's human check isn't running | `/manage` → the client's finding has an **Add** button |
| Two clients share one call log | Stop. Neither can see it until each has its own base |
| Last night's backup needs a look | The reason in the email. Earlier nights are still there |
| Anything from Stripe | The Stripe reference in the email |

**The agency site can't tell you when it is down itself.** Point an outside uptime monitor at
`https://www.juneaudigitaldesigns.com/api/health`, every 5 minutes, alerting on anything but a 200. It
also fails when the 15-minute checks or the nightly backup stop running.

**Something was deleted or overwritten.** Every night at 7:30 UTC the agency saves every record (leads,
customers, consent, accounts) and every client's call log to its private file store, and keeps 14 days.
In the agency repo, with a settings file holding the store and private-file keys:

```
node --env-file=<file> scripts/restore-backup.mjs                          # which nights exist
node --env-file=<file> scripts/restore-backup.mjs --date YYYY-MM-DD        # what is missing now
node --env-file=<file> scripts/restore-backup.mjs --date YYYY-MM-DD --write
```

It only puts back what is missing. `--match "portal:crm:*"` narrows it. `--calls <folder>` saves the call
logs as spreadsheets to import into Airtable by hand. Don't put back a client who has left. Signed
agreements, photos and recordings are not in the backup.

**Someone says a call never reached them.** Work backwards:
1. Twilio → the number's call log. Not there: the caller never reached us, so check their forwarding.
2. Retell → call history. Not there: the owner's phone or their voicemail answered it.
3. Make → `Post-call: {business}` → History. Not there: the receptionist isn't connected to it.
4. The call log itself. A call that dropped before giving anything useful is left out on purpose.

**A lead never arrived.** The form shows an error whenever we fail to save one, so ask what they saw.
Then the portal inbox's **Done** and **Possible spam**, then the client site's `/api/contact` logs.

**A text failed with error 30034.** The sending number isn't in an approved campaign's sender list.

**The console's Needs attention list** is the other place to look. It compares every client's number,
receptionist, call log and settings with what they should be.

### Trying plan changes on your own PC

Stripe can't reach your PC by itself:

```
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Put the `whsec_…` it prints in the agency repo's `.env.local` as `STRIPE_WEBHOOK_SECRET`.

---

## H. When a client leaves

1. `/manage` → the client → **Danger** shows exactly what will be removed and asks you to type the name.
   It writes an archive record first.
2. They get their site, content and call log through a private link that expires. Content is held back
   while money is owed. Their domain is theirs either way.
3. They can move the number to another company within 30 days, for $50.
4. Finish the removal within 46 days of them leaving. Backups hold their records for 14 more, and the
   privacy policy says they are gone within 60.

**Test clients only:** `npm run teardown -- --slug _e2e-{name}`. It refuses anything else.

---

## I. Turning the test phase off

The test clients count as real ones while `CONSOLE_INCLUDE_FIXTURES=1` is in `console/.env.local`. At
launch, set it to `0`, then clear their records:

```
npm run backfill-client-records -- --purge-fixtures            # shows what would go
npm run backfill-client-records -- --purge-fixtures --apply
```

Their sites, numbers and subscriptions are separate: use teardown above, then the console's
**Orphans** page for anything left over.
