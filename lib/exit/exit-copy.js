/**
 * lib/exit/exit-copy.js — every client-facing word the exit package puts in a departing client's
 * hands: the README at the root of the project, and the labels of the contact block that replaces
 * the lead forms.
 *
 * PENDING APPROVAL. Xander approves client-facing wording word for word. These strings are
 * drafts sent to him through the orchestrator (teardown-exit-handover-design.md); until he signs
 * them off, the exit runs only against `_e2e_` fixtures. Once approved, don't reword them without
 * sign-off. Use "inquiry", never "enquiry".
 */

export const EXIT_COPY_STATUS = 'pending-approval';

/** The contact block that replaces every lead form. Labels sit in front of the number and address. */
export const CONTACT_BLOCK = {
  callLabel: 'Call',
  emailLabel: 'Email',
};

/**
 * The README at the root of the exported project.
 *
 * @param {object} p
 * @param {string} p.businessName
 * @param {boolean} p.withContent  false when fees are owed: the content files are placeholders
 * @param {boolean} p.withImages   false when the images are held with the content
 * @param {boolean} p.hasRedirects true when vercel.json carries the site's redirects
 */
export function exitReadme({ businessName, withContent, withImages, hasRedirects }) {
  const lines = [
    `# ${businessName} website`,
    '',
    'This is your website as a Next.js project. It builds to plain files (HTML, CSS, JavaScript and images) that any static web host can serve.',
    '',
    '## Run it on your computer',
    '',
    '1. Install Node.js 20 or newer from https://nodejs.org.',
    '2. In this folder, run `npm install`, then `npm run dev`.',
    '3. Open http://localhost:3000.',
    '',
    '## Put it online',
    '',
    '1. Run `npm install`, then `npm run build`. The finished site is written to the `out` folder.',
    '2. Upload the contents of `out` to any static host, for example Vercel, Netlify, Cloudflare Pages or GitHub Pages.',
    '3. Point your domain at that host, following the host\'s instructions.',
    '',
  ];
  if (withContent) {
    lines.push(
      'A finished copy of the site is already in the `out` folder, so you can upload it without building.',
      '',
      '## Change the text',
      '',
      'All of the words, the phone number, the email address and the colors live in `src/data/site.ts`. Edit that file, then build again.',
      '',
    );
  } else {
    lines.push(
      '## Your content',
      '',
      'This copy has the design but not your content: `src/data/site.ts` and `src/data/seo-pages.ts` hold placeholders, so the pages build with empty text.',
      'Your content file is sent separately once every fee owed has been paid. Replace the placeholder files with it, then build again.',
      '',
    );
    if (!withImages) {
      lines.push('Your images are sent with the content file. Put them in `public/`, keeping the folder names.', '');
    }
  }
  lines.push(
    '## What is not included',
    '',
    'The things that connected this site to our systems have been removed, and they stop working:',
    '',
    '- the contact form (replaced with your phone number and email address)',
    '- delivery of web inquiries and AI callbacks',
    '- the AI receptionist, call routing and the call log',
    '- the client portal',
    '- form spam protection, visitor analytics and the block on unwanted bots',
    '',
  );
  if (hasRedirects) {
    lines.push(
      'Old page addresses are redirected to their new ones in `vercel.json`. Vercel reads that file; on another host, set up the same redirects there.',
      '',
    );
  }
  lines.push(
    'We don\'t support this copy after the Service ends. You may host it, change it and use it for your own business at any domain, for as long as you like. You may not sell it or use it as a template for another business.',
    '',
  );
  return lines.join('\n');
}
