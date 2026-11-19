/**
 * Every word of Intake › Photos and its Still to do rows, word for word as the mockup Xander
 * approved "as drawn" on 2026-11-19 (https://claude.ai/artifact/PuUEpTXZFkd4nk1RzBrMj6). Don't
 * reword one without his sign-off; test/intake-photos-step.test.mjs pins each.
 *
 * `{template}`, `{n}`, `{given}` and `{total}` are filled in; the rest is literal.
 */
export const PHOTO_WORDS = {
  stepLabel: 'Photos',
  title: 'Photos',
  intro: 'Every place the {template} template shows a photo. Upload the client\'s own. A place left empty keeps its stock stand-in and stays on Still to do.',

  hero: {
    title: 'Home hero',
    line: 'Behind the headline on the home page. One to five photos; they rotate in this order.',
    rules: 'Landscape 16:10 · at least 2048 px wide · JPEG, PNG, WebP, AVIF or GIF · up to 8 MB each',
    stockCaption: '{n} · Stock photo',
    standInBadge: 'STAND-IN',
    upload: 'Upload photos',
    drop: 'or drop them here',
  },
  logo: {
    title: 'Logo',
    line: 'In the nav and the footer. Without one, the business name shows as text.',
    rules: 'SVG, or PNG with a clear background · up to 8 MB',
    upload: 'Upload logo',
  },
  services: {
    title: 'Service photos',
    line: 'The photo at the top of each service\'s own page. Job photos, the "Our work" row on that page and on town pages, stay in Services › Photos.',
    rules: 'Landscape 3:2 · at least 1536 px wide · up to 8 MB',
    given: '{given} of {total} given',
    colService: 'SERVICE',
    colPhoto: 'PAGE PHOTO',
    colJobs: 'JOB PHOTOS',
    noJobs: 'None yet',
    upload: 'Upload',
    jobPhotos: 'Job photos ›',
    more: 'Show {n} more services',
  },
  reviews: {
    title: 'Review photos',
    line: 'Beside each review. Without one, the reviewer\'s initials show.',
    rules: 'Square · at least 256 px · up to 8 MB',
    add: 'Add photo',
  },

  /** Chips on a place. */
  stockStandIn: 'Stock stand-in',
  notGiven: 'Not given',
  optional: 'Optional',

  rail: {
    title: 'THIS TEMPLATE\'S PHOTOS',
    standIn: 'Stand-in',
    notGiven: 'Not given',
    optional: 'Optional',
    count: '{given} / {total}',
    portal: 'Photos the client sent from their portal land here too, waiting for Keep or Remove.',
    next: 'Next: Area & profiles',
  },

  /** Still to do's Photos column. */
  todo: {
    column: 'Photos',
    heroLabel: 'Home hero',
    heroDetail: 'Stock stand-in. Not given: the client\'s own photo.',
    logoLabel: 'Logo',
    logoDetail: 'The business name shows as text.',
    servicesLabel: 'Service photos',
    servicesDetail: '{given} of {total} services have a photo of their own. Their pages show stock stand-ins.',
  },
} as const;

/**
 * Wording the mockup doesn't draw, sent for approval on 2026-11-19 (S1 to S5) and not yet
 * answered. Shown only in states the mockup has no picture of: after an upload, and for the About
 * photo some templates have.
 */
export const PENDING_WORDS = {
  /** S1: an uploaded hero photo's caption, beside "{n} · Stock photo". */
  clientCaption: '{n} · Client photo',
  /** S2: the chip and rail value once the hero, logo or About photo is the client's. */
  given: 'Given',
  /** S3: a service's page-photo cell after an upload. */
  clientPhoto: 'Client photo',
  /** S5: the Services step's last button, now that Photos follows Services. */
  servicesNext: 'Next: Photos',
  /** S4: the About photo place. Its title is in the mockup's own note ("HVAC adds an About photo"). */
  about: {
    title: 'About photo',
    line: 'Beside the story in the About section.',
    rules: 'Portrait 4:5 · at least 1536 px wide · up to 8 MB',
  },
} as const;

/** Fill `{name}` holes. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
