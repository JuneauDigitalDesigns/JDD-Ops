/**
 * Xander's four cold email templates and his signature, word for word as he sent them on
 * 2026-11-28. Loaded into the store once, the first time the Cold emails page or a lead card asks;
 * after that the store is the source and the editor changes it. Don't reword anything here without
 * his sign-off.
 *
 * The only changes from what he sent:
 * - `[Business Name]` → `{{businessName}}`, `[name]`/`[Name]` → `{{firstName}}`;
 * - "[Insert specific observations from lead discovery …]" → `{{websiteObservations}}`;
 * - "[Insert something personal …]" → `{{personalNote}}`;
 * - the five-space indent before "P.S." dropped (HTML mail collapses it anyway);
 * - his closing question in `**bold**`, as approved with the polished layout ("Yes, use it").
 * "Voicemail full" keeps its empty "P.S." exactly as sent; the send shows a warning for it.
 *
 * 2026-11-29, his request: in the one template that's about an existing site, "website" links to
 * the lead's own site (`{{websiteUrl}}`); and in the signature, "Juneau Digital Designs" links to
 * the agency's own site. Both are `[text](url)` (render.ts); no other word changed.
 *
 * 2026-11-30, bug fix: settings are only ever seeded ONCE (store.ts's SET NX), so that signature
 * change never reached a signature already saved to KV before it shipped — his stored copy kept
 * the plain, unlinked line. `withAgencyLink` is the fix: `getSettings` runs every returned
 * signature through it, so the link appears without him retyping anything, and it leaves alone
 * anything that isn't exactly the old plain line (an already-linked one, or wording he changed).
 */
import type { ColdSettings, ColdTemplate, TemplateFit } from './types';

/** The company name as its own signature line, and what it links to. */
export const AGENCY_NAME_LINE = 'Juneau Digital Designs';
export const AGENCY_URL = 'https://juneaudigitaldesigns.com';
const AGENCY_NAME_LINK = `[${AGENCY_NAME_LINE}](${AGENCY_URL})`;

/**
 * A signature's company-name line, linked if it's still the plain text shipped before 2026-11-29.
 * Idempotent (an already-linked line isn't touched) and never touches a line the operator worded
 * differently — only the one exact line this feature used to ship.
 */
export function withAgencyLink(signature: string): string {
  return signature
    .split('\n')
    .map((line) => (line.trim() === AGENCY_NAME_LINE ? AGENCY_NAME_LINK : line))
    .join('\n');
}

interface Seed { id: string; name: string; fit: TemplateFit; subject: string; body: string }

export const SEED_TEMPLATES: Seed[] = [
  {
    id: 'no-website',
    name: 'No website',
    fit: 'no-website',
    subject: `I am looking at {{businessName}}'s online presence`,
    body: `Hi {{firstName}},

I was looking for your business online and noticed you don't appear to have a website. That can make it harder for potential customers to build trust, learn about your services, or take the next step in contacting you.

I run Juneau Digital Designs. We build professional websites that complement your Google Business Profile, along with business automations that help capture leads when you can't get to the phone. No more having to rely entirely on voicemail and manually sorting through missed calls.

We're not a marketing or advertising agency. We build the foundation that helps your business look professional and keeps opportunities from slipping through the cracks.

I've attached a flyer with a quick look at what we offer. **Would you be open to seeing a mockup?**

P.S. {{personalNote}}

Regards,`,
  },
  {
    id: 'website-needs-improvement',
    name: 'Website needs improvement',
    fit: 'has-website',
    subject: `A few ideas for {{businessName}}'s website`,
    body: `Hi {{firstName}},

I was looking at your [website]({{websiteUrl}}) and noticed a few things that could be improved. {{websiteObservations}} These things can make it harder for potential customers to build trust and take the next step in contacting you.

I run Juneau Digital Designs. We build and improve professional websites that complement your Google Business Profile, along with business automations that help capture leads when you can't get to the phone. No more having to rely entirely on voicemail and manually sorting through missed calls.

We're not a marketing or advertising agency. We focus on building the foundation that helps your business look professional and keeps opportunities from slipping through the cracks.

I've attached a flyer with a quick look at what we offer. **Would you be open to seeing what we could improve?**

P.S. {{personalNote}}

Regards,`,
  },
  {
    id: 'voicemail-full',
    name: 'Voicemail full',
    fit: 'any',
    subject: `A quick follow-up about {{businessName}}`,
    body: `Hi {{firstName}},

I tried giving your business a call and reached your voicemail, but it appears your inbox is full and I wasn't able to leave a message. If a potential customer runs into the same issue, that could mean a missed opportunity.

I run Juneau Digital Designs. We build professional websites that complement your Google Business Profile, along with business automations that help capture leads when you can't get to the phone. No more having to rely entirely on voicemail and manually sorting through missed calls.

We're not a marketing or advertising agency. We build the foundation that helps your business look professional and keeps opportunities from slipping through the cracks.

I've attached a flyer with a quick look at what we offer. **Would you be open to seeing a mockup?**

P.S.

Regards,`,
  },
  {
    id: 'voicemail-no-website',
    name: 'Left a voicemail, no website',
    fit: 'no-website',
    subject: `Following up on my call to {{businessName}}`,
    body: `Hi {{firstName}},

I just tried giving your business a call but reached your voicemail, so I thought I'd follow up by email.

I also noticed you don't appear to have a website. Potential customers need a place to learn about your services, build trust, and take the next step.

I run Juneau Digital Designs. We build professional websites that complement your Google Business Profile, and business automations including AI receptionists that help handle missed calls, capture lead information, and notify you when a potential customer reaches out.

We're not a marketing or advertising agency. We focus on building the foundation that helps your business look professional and keeps opportunities from slipping through the cracks.

I've attached a flyer with a quick look at what we offer. **Would you be open to seeing a mockup?**

P.S. {{personalNote}}

Regards,`,
  },
];

export function seedTemplates(now: number): ColdTemplate[] {
  return SEED_TEMPLATES.map((s) => ({ ...s, version: 1, createdAt: now, updatedAt: now, history: [] }));
}

/** His signature, as sent, with the company name linking to the agency's own site (his request, 2026-11-29). */
export const SEED_SIGNATURE = `Xander Juneau
Owner | Founder
${AGENCY_NAME_LINK}
☎️ (407) 984-7493
✉️ xander.juneau@juneaudigitaldesigns.com`;

/**
 * The starting settings. The three footer lines are empty on purpose: they are his words, still to
 * come, and nothing sends until all three are set. The limits are the plan's warm-up start.
 */
export const DEFAULT_SETTINGS: ColdSettings = {
  fromName: 'Xander Juneau',
  fromEmail: 'xander.juneau@juneaudigitaldesigns.com',
  signature: SEED_SIGNATURE,
  postalAddress: '',
  optOutLine: '',
  adLine: '',
  dailyCap: 5,
  minGapMinutes: 2,
  repeatWarnDays: 14,
  restrictedStates: 'block',
};
