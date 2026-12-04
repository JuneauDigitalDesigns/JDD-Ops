# Twilio Support request — update JDD's approved notification campaign

**Status:** draft for Xander to review and send from the Twilio Console (Help → Create a ticket).
Nothing has been changed in Twilio. Delete this file once the ticket is resolved; it is not
committed.

**Why a ticket:** Twilio's docs allow API edits only on campaigns whose status is `FAILED`
(private beta). An approved (`VERIFIED`) campaign "can't be edited", and deleting it "blocks all
A2P 10DLC messaging" on the service for the several days a replacement takes. Support is the only
route that might change it in place. If they say no, the fallback is a second campaign on a new
Messaging Service, then moving the notification number across with no gap in texting.

---

## The message to send

> **Subject:** Request to update an approved A2P 10DLC campaign (enable embedded links, refresh samples)
>
> Hello,
>
> We'd like to update our approved A2P 10DLC campaign in place, without deleting it. Deleting it
> would stop every account notification we send while a replacement is vetted.
>
> - Messaging Service SID: MGd65c80f165d080f5d6d5b451ac4f431c
> - Campaign (Usa2p) SID: QE2c6890da8086d771620e9b13fadeba0b — TCR campaign ID C5I0DHY
> - Brand registration SID: BN6051caf4a60936c690c106d5a72f2de9
> - Use case: ACCOUNT_NOTIFICATION (unchanged)
>
> Our messages will now include a link to the recipient's own account in our client portal
> (juneaudigitaldesigns.com, our own domain, no URL shortener). We also send a second, related
> notification (a new-lead alert) that the current registration doesn't describe. We'd like to:
>
> 1. Set **has_embedded_links** to **true**.
> 2. Replace the **description**, **message flow** and **message samples** with the versions below.
>
> The use case, opt-in/opt-out/help keywords and messages, recipients and consent model are all
> unchanged. Recipients are still only our own paying account holders who opted in.
>
> Can this be done on the existing campaign? If an in-place change isn't possible, could you tell
> us whether the campaign keeps sending during any re-review, and what the recommended path is?
>
> Thank you,
> Xander Juneau — Juneau Digital Designs

Attach or paste the three blocks below.

---

## New description

```
Juneau Digital Designs provides websites and an AI phone receptionist to small businesses. This campaign sends account notifications to our own paying account holders (the business owner), never to consumers: (1) a new-lead alert when a contact-form lead from their website is recorded in their client portal, and (2) an end-of-call notification after our AI receptionist completes a call with one of their customers. Each message names the sender ("JDD Notification Service"), gives the lead's name and priority, and links to that lead in the account holder's own client portal at juneaudigitaldesigns.com. Messages go only to the mobile number the account holder provided and opted in with for this purpose. No marketing is sent.
```

## New message flow

```
Account holders opt in, optionally, in either of two places. In both, the same unchecked checkbox sits directly beside the mobile number field and reads:

"Yes, text me call summaries, new-lead alerts, and service alerts about my own Juneau Digital Designs account at the mobile number above. Consent is not a condition of purchase. Message and data rates may apply. Message frequency varies based on call and lead volume. Reply STOP to opt out, HELP for help. See SMS Terms and Privacy Policy."

1. During purchase, on the Service Agreement page (juneaudigitaldesigns.com/agreement, reached from the pricing page). The box is never pre-selected, and is separate from accepting the agreement. Customers can buy without it.
2. At any time, in their signed-in client portal under Settings > Text alerts. There they can turn alerts on (entering the number and ticking the same box), change the number, or turn alerts off. Replying STOP also opts out.

We keep an auditable record of each consent: timestamp, IP address, user agent, the number, and a hash of the exact wording shown. Numbers and consent are never sold, rented or shared for marketing. SMS Terms (juneaudigitaldesigns.com/sms-terms) and the Privacy Policy (juneaudigitaldesigns.com/privacy-policy) are linked from both places.
```

## New message samples

```
JDD Notification Service
New lead from Maria Lopez.
View it: https://www.juneaudigitaldesigns.com/portal/l/7Kq2Xw9P
Reply STOP to opt out, HELP for help
```

```
JDD Notification Service
Name: Santa Juno
Priority: Callback
The full lead is in your portal: https://www.juneaudigitaldesigns.com/portal/l/rB4mT8sZ
Reply STOP to opt out, HELP for help
```

```
JDD Notification Service
Name: Dana Brooks
Priority: Emergency
The full lead is in your portal: https://www.juneaudigitaldesigns.com/portal/l/Hc3Vn6Lq
Reply STOP to opt out, HELP for help
```

## Decisions these drafts make, for Xander to confirm before sending

- **Both texts gain a "Reply STOP to opt out, HELP for help" line,** and the new-lead text gains the
  "JDD Notification Service" header. The approved samples carried that STOP line, so reviewers
  expect it, and our texts currently don't send it. The cost: with the link, each text runs to
  two SMS segments.
- **The new-lead text changes** from "New lead from Maria Lopez — open your portal." to the
  header/name/link form above.
- **`has_embedded_phone` stays `true`,** as registered, even though the texts no longer include a
  phone number. That's harmless and keeps the option open.
- **The message flow describes only what is live today:** the agreement page and portal Settings.
  The sales-call close work drops the signed agreement. If it changes where owners opt in to texts,
  this registration has to change again, so the sales-call work keeps text opt-in with the client
  (portal Settings).
