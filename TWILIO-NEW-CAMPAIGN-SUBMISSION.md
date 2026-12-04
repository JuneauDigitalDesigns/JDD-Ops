# New A2P campaign submission: JDD owner texts, Customer Care (v2)

**Status:** draft for Xander, written 2026-11-16. **Nothing has been sent to Twilio, bought, created or
changed.** This file is untracked and not committed. Delete it once the new campaign is VERIFIED and
switched on.

**Use case: `CUSTOMER_CARE`** (Xander, 2026-11-16), not `ACCOUNT_NOTIFICATION` as the plan had it. The description's first two sentences change to match; everything else in it is as the plan drafted.

**Why a new campaign:** Twilio told Xander an approved campaign can't be edited. So the replacement
gets its own campaign on a **new Messaging Service with a new local number** (path A in the plan,
https://claude.ai/artifact/G9tmp3X4Yk77y9tPkxoQRZ). This supersedes the support-ticket draft
`TWILIO-SUPPORT-campaign-update.md`, which asked for an in-place edit.

**The live v1 campaign stays untouched until the switch** (section 5):
- service `MGd65c80f165d080f5d6d5b451ac4f431c`, campaign `QE2c6890da8086d771620e9b13fadeba0b`;
- number +1 689 329 2464;
- `OWNER_TEXT_CAMPAIGN` unset on the agency site, so every owner text and every opt-in page keeps
  showing v1.

Nothing in sections 1 to 4 changes what owners receive today.

---

## 0. Before you submit: what must be live on the site first

Reviewers read the public pages while the campaign is in review, so these come first. Submitting
(section 2) is the step that costs the $15 vetting fee.

| # | Must be true | State on 2026-11-16 |
|---|---|---|
| 0.1 | The two-card text-alerts choice is live on both agreement pages | **Done:** #140 merged (3f47c31) |
| 0.2 | The Terms of Service rename is live: `/agreement` → `/terms/accept`, `/agree/[code]` → `/terms/[code]`, page titled "Terms of Service" | **Not built.** It waits on your approval (terms-of-service session). If you submit before it ships, use message flow **B** in section 2 |
| 0.3 | `/sms-terms` describes the v2 program: a customer care program for account holders (its current text already says "customer care", which now matches); both opt-in places; the two cards; the four v2 sample texts; the opt-in screenshots from section 3 | **Not done.** This is the plan's step 2: one agency PR, with its wording for your approval |
| 0.4 | The screenshots in section 3 are published on `/sms-terms` | Not taken yet |

**Your decision for 0.3 (v1 overlap):** while the new campaign is in review, production still runs v1.
So the live agreement pages show the **v1** checkbox text, but this submission quotes the **v2** text.
- **Recommended:** `/sms-terms` describes the v2 program and shows v2 screenshots taken on a preview
  deploy with `OWNER_TEXT_CAMPAIGN=v2`, labelled as the opt-in screens. The v1 campaign is already
  verified and its texts are a subset of v2's, so its program description gains nothing false.
- **Or:** show both, v1 as "current" and v2 as "from [switch date]". It's more accurate, but it's a
  longer page to approve and more for a reviewer to parse.

---

## 1. Twilio setup before registering (none of this touches live texts)

These are the plan's steps 3 to 7, unchanged.

1. **Buy a number:** United States, **Local**, SMS-capable, area code 689 (407 or 321 also work).
   Never toll-free. About $1.15/mo. Friendly name: `JDD Notification Sender 2`
2. **Create a Messaging Service:** friendly name `JDD Owner Texts`
3. **Sender Pool:** add **only** the new number. Leave +1 689 329 2464 in the old service.
4. **Integration → incoming messages webhook:** `https://www.juneaudigitaldesigns.com/api/webhooks/twilio-sms`
5. **Opt-Out Management:** turn on **Advanced Opt-Out** and paste the following. These match what the
   agency site answers under v2 (`SMS_KEYWORD_RULES.v2` in `app/lib/owner-text-campaign.ts`), word for word.

Opt-in reply (206 chars):
```
Juneau Digital Designs: You are opted in to account alerts about your calls, leads, customer messages and service. Msg & data rates may apply. Message frequency varies. Reply HELP for help, STOP to opt out.
```
Opt-out reply (126 chars):
```
Juneau Digital Designs: You are unsubscribed and will get no more account alerts from this number. Reply START to resubscribe.
```
Help reply (190 chars):
```
Juneau Digital Designs account alerts: texts about your calls, leads, customer messages and service. Msg & data rates may apply. Reply STOP to opt out. Help: support@juneaudigitaldesigns.com
```
Opt-in keywords: `START, YES, UNSTOP`
Opt-out keywords: `STOP, CANCEL, QUIT, OPTOUT, UNSUBSCRIBE, STOPALL, REVOKE, END`
Help keywords: `HELP, INFO`

---

## 2. Register the campaign: the copy-paste fields

Messaging → Regulatory Compliance → Campaigns → register a new campaign.

| Field | Value |
|---|---|
| Brand | the existing Juneau Digital Designs brand, `BN6051caf4a60936c690c106d5a72f2de9` (APPROVED; no new brand needed) |
| Messaging Service | the new one from section 1 |
| Use case | **Customer Care** (`CUSTOMER_CARE`). Xander, 2026-11-16: JDD will text owners about everything to do with their business, not only account notices. Same $10/mo and $15 vetting as Account Notification |
| Messages contain links | **Yes** |
| Messages contain phone numbers | **Yes**, as now. No sample has one, but it can't be changed later and declaring it does no harm |
| Direct lending | No |
| Age-gated content | No |
| Privacy policy URL, if asked | `https://www.juneaudigitaldesigns.com/privacy-policy` |
| Terms URL, if asked | `https://www.juneaudigitaldesigns.com/sms-terms` |
| Opt-in, opt-out and help messages and keywords | as in section 1, step 5 |


### Campaign description (951 of 40 to 4,096 chars)

```
Juneau Digital Designs provides websites and an AI phone receptionist to small businesses. This campaign is customer care for our own paying account holders, who are the business owners, and never for consumers. It keeps them informed about their account and the services we run for their business: (1) a new-lead alert when a contact-form lead from their website reaches their client portal; (2) an end-of-call notification after our AI receptionist handles a call for their business; (3) an alert when one of their customers sends a message to their portal; and (4) occasional service notices about their own account, such as included minutes running low. Each message identifies Juneau Digital Designs, and most link to the item in the account holder's own signed-in portal on juneaudigitaldesigns.com, our own domain, with no URL shortener. Messages go only to the mobile number the account holder provided and opted in with. No marketing is sent.
```

### Message flow A: use this once the Terms of Service rename is live (2029 of 40 to 2,048 chars)

```
Recipients are our own account holders: the owner of a business that uses Juneau Digital Designs' website and AI receptionist service. They opt in themselves, optionally, in either of two places. Both show the same unchecked checkbox directly beside the mobile number field, and it reads:

"Yes, text me call summaries, new-lead alerts, customer-reply alerts, and service alerts about my own Juneau Digital Designs account at the mobile number above. Consent is not a condition of purchase. Message and data rates may apply. Message frequency varies based on call and lead volume. Reply STOP to opt out, HELP for help. See SMS Terms and Privacy Policy."

1. At purchase, on our Terms of Service acceptance page (juneaudigitaldesigns.com/terms/accept, after sign-up, or a private link we send after a sales call). The page asks the account holder to choose "Yes, text me about new leads and calls" or "No text messages". Neither is pre-selected. The mobile number field and the checkbox are shown when the account holder chooses to receive text alerts. The box is never pre-selected and is separate from accepting the terms. Choosing "No text messages" records no number and no consent, and the customer can buy either way.
2. At any time, in their signed-in client portal under Settings > Text alerts, where they can turn alerts on (entering the number and ticking the same box), change the number, or turn alerts off.

Both pages require an account, so the exact wording and screenshots of both opt-in screens are published at https://www.juneaudigitaldesigns.com/sms-terms. Texts begin only after the box is checked and the mobile number is saved. Replying STOP opts out, as does turning alerts off in Settings. We keep an auditable record of each consent: timestamp, IP address, user agent, the number, and a hash of the exact wording shown. Numbers and consent are never sold, rented or shared for marketing. Terms: https://www.juneaudigitaldesigns.com/sms-terms. Privacy: https://www.juneaudigitaldesigns.com/privacy-policy.
```

### Message flow B: use this only if you submit before the rename ships (2020 chars)

It is the same as A except that it names "our service agreement page (juneaudigitaldesigns.com/agreement, ...)" and says "separate from accepting the agreement".

```
Recipients are our own account holders: the owner of a business that uses Juneau Digital Designs' website and AI receptionist service. They opt in themselves, optionally, in either of two places. Both show the same unchecked checkbox directly beside the mobile number field, and it reads:

"Yes, text me call summaries, new-lead alerts, customer-reply alerts, and service alerts about my own Juneau Digital Designs account at the mobile number above. Consent is not a condition of purchase. Message and data rates may apply. Message frequency varies based on call and lead volume. Reply STOP to opt out, HELP for help. See SMS Terms and Privacy Policy."

1. At purchase, on our service agreement page (juneaudigitaldesigns.com/agreement, after sign-up, or a private link we send after a sales call). The page asks the account holder to choose "Yes, text me about new leads and calls" or "No text messages". Neither is pre-selected. The mobile number field and the checkbox are shown when the account holder chooses to receive text alerts. The box is never pre-selected and is separate from accepting the agreement. Choosing "No text messages" records no number and no consent, and the customer can buy either way.
2. At any time, in their signed-in client portal under Settings > Text alerts, where they can turn alerts on (entering the number and ticking the same box), change the number, or turn alerts off.

Both pages require an account, so the exact wording and screenshots of both opt-in screens are published at https://www.juneaudigitaldesigns.com/sms-terms. Texts begin only after the box is checked and the mobile number is saved. Replying STOP opts out, as does turning alerts off in Settings. We keep an auditable record of each consent: timestamp, IP address, user agent, the number, and a hash of the exact wording shown. Numbers and consent are never sold, rented or shared for marketing. Terms: https://www.juneaudigitaldesigns.com/sms-terms. Privacy: https://www.juneaudigitaldesigns.com/privacy-policy.
```

**What changed from the old ticket's flow, and why:**
- the two-card choice, and the clause "shown when the account holder chooses to receive text alerts" (#140, approved 2026-11-15);
- the close-wizard link page, added as a purchase route;
- the `/terms/accept` rename;
- screenshots on `/sms-terms`, because both opt-in pages need sign-in.

Unchanged: the checkbox text, and its place beside the number, unchecked and separate from acceptance.

### Sample messages

These are exactly what the agency site sends under `OWNER_TEXT_CAMPAIGN=v2` with links on (`leadAlertBodyV2`, `callBriefBodyV2`, `replyAlertBodyV2`). Only the bracketed names and the 8-character link ids vary. The format was approved 2026-11-08.

**Sample 1: new lead** (170 chars)

```
New lead in your portal
From: [Customer Name]
View it: https://www.juneaudigitaldesigns.com/portal/l/7Kq2Xw9P
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

**Sample 2: call, callback** (192 chars)

```
New call lead in your portal
Name: [Caller Name]
Priority: Callback
View it: https://www.juneaudigitaldesigns.com/portal/l/rB4mT8sZ
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

**Sample 3: call, emergency** (193 chars)

```
New call lead in your portal
Name: [Caller Name]
Priority: Emergency
View it: https://www.juneaudigitaldesigns.com/portal/l/Hc3Vn6Lq
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

**Sample 4: customer replied** (172 chars)

```
New message in your portal
From: [Customer Name]
View it: https://www.juneaudigitaldesigns.com/portal/customers
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

**Sample 5: service alert (nothing sends this yet; see 6.1)** (208 chars)

```
Service alert for your account
You have used 90% of your included minutes this billing period.
Details: https://www.juneaudigitaldesigns.com/portal
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

**Sample 6: call, job booked** (170 chars)

```
New job booked in your portal
For: Jane Smith
View it: https://www.juneaudigitaldesigns.com/portal/l/Ab3xZ9kP
Juneau Digital Designs: Reply STOP to opt out, HELP for help
```

---

## 3. Screenshots to take (for `/sms-terms`, and to keep on file)

Take them on a preview or test deploy with `OWNER_TEXT_CAMPAIGN=v2`, so the words in the screenshots
match the words quoted in the message flow. Production shows v1 until the switch.

1. **The Terms of Service acceptance page, as a buyer first sees the choice:** the heading
   "TEXT ALERTS · CHOOSE ONE" and both cards, neither selected.
2. **The same page with "Yes, text me about new leads and calls" chosen:** the mobile number field,
   then the unchecked box with its full text directly below, and the SMS Terms and Privacy Policy
   links visible.
3. **Optional: "No text messages" chosen,** to show a buyer can accept the terms without texts.
4. **Portal Settings › Text alerts under v2:** the number field and the same unchecked box, with
   "Turn on text alerts".

The existing files in the notes folder (`campaign-optin-agreement.webp`,
`campaign-optin-portal-settings.png`, 2026-11-11) show the old single checkbox. Don't reuse the
agreement one.

---

## 4. After you submit

- **Wait for VERIFIED.** Twilio says up to 5 business days, and to contact Support after 10; plan for
  two weeks. Owner texts keep going out on v1 the whole time. If it fails, edit and resubmit the same
  campaign. That doesn't charge the $15 again.
- **Test send:** once VERIFIED, use Send an SMS from the new service to your own mobile with sample 1.
  Error 30034 means number registration is still settling. Wait and retry.

---

## 5. The switch (one sitting, after a delivered test send)

In the agency site's Vercel project, set these together. They take effect on the next deploy.

| Variable | New value |
|---|---|
| `OWNER_TEXT_CAMPAIGN` | `v2`. Flips every owner text, the keyword replies, both agreement pages' wording and cards, portal Settings (turn-on allowed) and `/sms-terms` to v2 |
| `TWILIO_NOTIFICATION_NUMBER` | the new number, as `+1XXXXXXXXXX` |
| `TWILIO_MESSAGING_SERVICE_SID` | the new `MG…` SID |
| `OWNER_TEXT_LINKS` | `on` |
| `SMS_WEBHOOK_URL` | `https://www.juneaudigitaldesigns.com/api/webhooks/twilio-sms` |

Also confirm `SMS_DOUBLE_OPTIN` is off or unset. Then redeploy (`/sms-terms` is prerendered, so it
changes only on a deploy). After that:
- update jdd-ops `.env` (`TWILIO_MESSAGING_SERVICE_SID`, `TWILIO_NOTIFICATION_NUMBER`), only after
  VERIFIED, because `onboard.js` refuses an unapproved campaign;
- submit a test lead and place a test call: each text should come from the new number, in the new
  wording, with a working link;
- then the plan's clean-up: delete the old campaign (before about Dec 14, to skip a renewal), move
  +1 689 314 5306 and +1 207 569 3204 to the new service, delete the old service and release
  +1 689 329 2464.

**Owners who opted in under v1:** their consent was given to the v1 wording (call summaries and service
alerts). After the switch, the code texts them in the new formats and also sends new-lead and
customer-reply alerts, which `ownerLeadAlertsEnabled` and `ownerReplyAlertsEnabled` turn on under v2
for everyone with consent. Whether they should re-confirm under the v2 wording first is your call
(6.3).

---

## 6. Decisions for you before submitting

1. **Sample 5 (service alert):** nothing sends it yet, but the consent wording promises service
   alerts, and a campaign can't be edited later. The plan keeps it. Delete it from section 2 if you'd
   rather register only what sends today.
2. **The `/sms-terms` overlap** (0.3): a v2-only page (recommended), or both versions.
3. **Owners who opted in under v1:** keep their consent across the switch, or ask them to re-confirm
   under the v2 wording, which names new-lead alerts. The terms-of-service session's local evidence
   says nobody is a paying client yet, so today this may only affect test accounts.
4. **The rename timing** (0.2): wait for `/terms/accept` and use flow A, or submit now with flow B and
   keep the 301 from `/agreement` for good.
