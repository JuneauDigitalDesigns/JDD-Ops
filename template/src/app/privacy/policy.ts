// The privacy policy every client site publishes at /privacy (Terms of Service 7.2: JDD publishes
// it, so the client doesn't have to supply one).
//
// WORD FOR WORD as Xander approved it on 2026-11-16, with his answers to the 17 review points
// (the client-privacy-policy Artifact), and updated on 2026-12-23 for what sites have gained since:
// missed calls, texts, review feedback, customer records, text-back and the form message check.
// Don't reword a sentence without his sign-off:
// console/test/privacy-policy.test.mjs asserts every one verbatim. Several sentences are only true
// of some sites, so they show only when the facts say so:
//
//   receptionist  the site has the AI receptionist (every tier except web-only)
//   callback      the receptionist calls web-form leads back (Growth and Enterprise)
//
// jdd-ops/lib/site-privacy.js copies this file into every client repo on every export and every
// onboard.js run, and decides the two facts there. It must stay self-contained: no imports.

export const PRIVACY_POLICY_DATE = 'December 23, 2026';

/** JDD's privacy address: the contact when the client's site.ts has no email (review point 3). */
export const JDD_PRIVACY_EMAIL = 'privacy@juneaudigitaldesigns.com';

export interface PolicyFacts {
  receptionist: boolean;
  callback: boolean;
}

/** The parts of a site's content the policy reads. A client's CONTENT satisfies it as is. */
export interface PolicyContent {
  brand: { name: string; email?: string | null; phone?: string | null; phoneHref?: string | null; address?: string | null };
  extensions?: { serviceAreaBusiness?: boolean | null } | null;
}

/** A paragraph, optionally opening with a lead-in shown in italics. */
export interface Paragraph {
  lead?: string;
  text: string;
}

export interface ContactLine {
  label?: string;
  text: string;
  href?: string;
}

export interface Section {
  heading: string;
  paragraphs?: Paragraph[];
  list?: string[];
  after?: Paragraph[];
  contact?: ContactLine[];
}

export interface Policy {
  title: string;
  updated: string;
  intro: string;
  sections: Section[];
}

const clean = (v: string | null | undefined) => (typeof v === 'string' ? v.trim() : '');
const when = <T,>(cond: boolean, ...items: T[]): T[] => (cond ? items : []);

export function privacyPolicy(content: PolicyContent, { receptionist, callback }: PolicyFacts): Policy {
  const business = clean(content.brand.name);
  const email = clean(content.brand.email);
  const phone = clean(content.brand.phone);
  // A service-area business keeps its street address off the whole site; this page included.
  const address = content.extensions?.serviceAreaBusiness === true ? '' : clean(content.brand.address);
  const r = receptionist;
  const c = receptionist && callback;

  return {
    title: 'Privacy Policy',
    updated: PRIVACY_POLICY_DATE,
    intro: `This policy explains what ${business} collects through this website and our phone line, why we collect it, who handles it for us, and how long we keep it.`,
    sections: [
      {
        heading: 'Who we are',
        paragraphs: [
          {
            text:
              `${business} runs this website and decides how the information you give us is used. ` +
              `Juneau Digital Designs builds and hosts this website and runs our inquiry form${r ? ', phone answering, call log and customer records' : ''} for us. ` +
              'It handles your information only on our behalf, to provide those services.',
          },
        ],
      },
      {
        heading: 'What we collect',
        paragraphs: [
          {
            lead: 'When you send an inquiry through our website.',
            text: 'Your name, the phone number or email address you enter, and any message you write.',
          },
          ...when<Paragraph>(c, {
            text:
              'If you tick the box agreeing to a call back or a text, we also keep a record of that agreement: the words you agreed to, the page you were on, the time, your IP address and your browser type.',
          }),
          ...when<Paragraph>(r, {
            lead: 'When you call us.',
            text:
              'Calls ring our team first. If nobody answers, our AI receptionist answers for us, and it tells you at the start of the call that the call is recorded. ' +
              'On those calls we collect the number you call from, what you tell us (such as your name, a number to call you back on, your address, your email address and what you need), a recording of the call, a written transcript and a summary. ' +
              'Calls our team answers are not recorded. ' +
              'If you hang up before we can help you, we keep your number and the time you called, so we can call you back.',
          }),
          ...when<Paragraph>(r, {
            lead: 'When you text us.',
            text: 'The number you text from and what you write.',
          }),
          ...when<Paragraph>(r, {
            lead: 'When you send us feedback on our review page.',
            text: 'Your star rating, what you write, and your name and contact details if you add them.',
          }),
          ...when<Paragraph>(r, {
            lead: 'When we work for you.',
            text:
              'Your contact details, your appointments and jobs, our notes, our messages with you, details of your equipment, ' +
              'and photos of your equipment and our work.',
          }),
          {
            lead: 'When you visit the site.',
            text:
              'Like any website, our hosting provider receives your IP address and basic details about your browser and device when a page loads. ' +
              'We count visits with Vercel Web Analytics, which does not use third-party cookies and does not identify you personally. ' +
              "We don't use Google Analytics, advertising cookies or tracking pixels.",
          },
          {
            lead: 'To keep out spam.',
            text:
              'Our inquiry form uses Cloudflare Turnstile to check that a person, not an automated program, is sending it. ' +
              'To do that, Cloudflare looks at your IP address and technical details about your browser and device. ' +
              'It does not read what you type into the form. ' +
              'Cloudflare also uses these details to improve its bot detection. ' +
              'We also use your IP address, phone number and email address to limit repeated submissions.' +
              (r ? ' An AI model may read the message you write, to check that it is a genuine request.' : ''),
          },
        ],
      },
      {
        heading: 'How we use it',
        list: [
          'To answer your inquiry and provide the service you asked about.',
          ...when(c, 'To call or text you back, if you ticked the box asking us to.'),
          ...when(c, 'To tell our AI receptionist what your request is about before it calls you.'),
          `To let our team know about your inquiry${r ? ', call or text' : ''}, with a text, email or notification to our own devices that may include your name, your number and what you need.`,
          ...when(r, 'To keep track of the work we do for you, and to remind us when your equipment is due for service.'),
          'To keep a record of our calls and inquiries.',
          'To keep our form free of spam and abuse.',
          'To understand how many people visit the site and which pages they use.',
          'To see how the site appears in Google search results. Juneau Digital Designs uses Google Search Console for this, which shows totals such as search terms and clicks and does not identify you.',
        ],
        after: [{ text: 'We do not sell your personal information, and we do not share it for advertising.' }],
      },
      ...when<Section>(c, {
        heading: 'Calls back from our AI receptionist',
        paragraphs: [
          {
            text:
              'If you tick the box on our form agreeing to a call back, our AI receptionist may call you at the number you entered, about your request, using an AI-generated voice. ' +
              'The call is recorded, and it starts by saying so. We call only people who ticked the box. ' +
              "You don't have to agree in order to buy anything, and you can phone us instead.",
          },
        ],
      }),
      ...when<Section>(r, {
        heading: 'Call recording',
        paragraphs: [
          {
            text:
              'Florida law requires everyone on a call to consent before it is recorded. ' +
              'Our AI receptionist says at the start of every call it handles that the call is recorded. ' +
              "If you don't want to be recorded, you can end the call and contact us by email instead.",
          },
        ],
      }),
      {
        heading: 'Text messages',
        paragraphs: [
          {
            text:
              'If you give us your mobile number and agree to texts, on our form or on a call, we may text you about your inquiry. ' +
              'These texts are about your inquiry only, never marketing. Agreeing is optional. ' +
              'Message frequency varies, and message and data rates may apply. Reply STOP to stop the texts, or HELP for help.',
          },
          {
            text:
              'No mobile information is sold, rented or shared with third parties or affiliates for marketing or promotional purposes. ' +
              'Your number is shared only with our messaging provider, to deliver the texts. ' +
              'Text messaging opt-in data and consent records are not shared with any third party.',
          },
        ],
      },
      {
        heading: 'Who handles your information',
        paragraphs: [{ text: `Juneau Digital Designs, and the providers it uses to run this site${r ? ' and our phone line' : ''} for us:` }],
        list: [
          `Vercel: website hosting${r ? ', visit counts and photo storage' : ' and visit counts'}`,
          'Cloudflare: form protection',
          `Upstash: storage of inquiries${r ? ', messages, missed calls and customer records' : ''}`,
          'Resend: emails to our team',
          'Twilio: phone calls and text messages',
          ...when(
            r,
            'Retell AI: the AI receptionist, call recordings, transcripts and summaries',
            'OpenAI: the AI model the receptionist uses, through Retell AI',
            'Make.com: moving call details into our call log',
            'Airtable: our call log',
            'Anthropic: the AI model that checks messages sent through the contact form',
          ),
          'Google: Search Console',
        ],
        after: [{ text: "We may also share information when the law requires it, or to protect someone's safety or our rights." }],
      },
      {
        heading: 'How long we keep it',
        list: [
          `Inquiries sent through our form${r ? ' or by text' : ''}: deleted automatically about 13 months after they were last updated, or sooner if we delete them.`,
          ...when(r, 'Feedback from our review page: deleted automatically about 13 months after it was last updated.'),
          ...when(
            r,
            'Call details and summaries: kept in our call log while we use Juneau Digital Designs, and deleted within 60 days after we stop.',
            'Call recordings and transcripts: deleted automatically one year after the call.',
            'Missed calls, where you hung up before we could help you: deleted from our missed call list 30 days after the call.',
            'Customer records, including messages, job notes, equipment details and photos: kept for as long as we need them while we use Juneau Digital Designs, and deleted within 60 days after we stop.',
            'Numbers that texted STOP, or that we have asked for a review: kept, so that we don\'t text them again.',
          ),
          ...when(c, 'Your agreement to a call back or a text: kept for five years, as proof of that agreement.'),
          'Records used to limit repeated submissions: deleted within one day.',
        ],
      },
      {
        heading: 'Your choices',
        paragraphs: [
          {
            text:
              'You can ask us what information we hold about you, or ask us to correct or delete it, by contacting us below. ' +
              'We will respond within 30 days. ' +
              'We may need to keep some records where the law requires it, such as proof that you agreed to a call or a text. ' +
              'To stop texts, reply STOP.',
          },
        ],
      },
      {
        heading: 'Children',
        paragraphs: [{ text: "This site is not meant for children under 13, and we don't knowingly collect their information." }],
      },
      {
        heading: 'Security',
        paragraphs: [
          {
            text:
              'We and Juneau Digital Designs use reasonable safeguards, including encryption whenever information travels between your browser and this site. ' +
              'No system is perfectly secure.',
          },
        ],
      },
      {
        heading: 'Changes to this policy',
        paragraphs: [{ text: 'We may update this policy. The date at the top shows when it last changed.' }],
      },
      {
        heading: 'Contact us',
        contact: [
          { text: business },
          ...when<ContactLine>(Boolean(address), { text: address }),
          ...when<ContactLine>(Boolean(email), { label: 'Email: ', text: email, href: `mailto:${email}` }),
          ...when<ContactLine>(Boolean(phone), { label: 'Phone: ', text: phone, href: clean(content.brand.phoneHref) || undefined }),
          ...when<ContactLine>(!email, {
            label: 'Or write to Juneau Digital Designs, which runs this site for us: ',
            text: JDD_PRIVACY_EMAIL,
            href: `mailto:${JDD_PRIVACY_EMAIL}`,
          }),
        ],
      },
    ],
  };
}
