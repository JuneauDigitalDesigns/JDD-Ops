/**
 * Every word of Intake › Photos and its Still to do rows, word for word as the mockup Xander
 * approved "as drawn" on 2026-11-19 (https://claude.ai/artifact/PuUEpTXZFkd4nk1RzBrMj6), plus the
 * five for states the mockup doesn't draw, which he approved the same day (S1 to S5, marked below).
 * Don't reword one without his sign-off; test/intake-photos-step.test.mjs pins each.
 *
 * The stock rule changed on 2026-12-20 ("Hero only, labelled"): the intro, the shot list, the owner
 * and crew places and their Still to do rows, and the service photos' Still to do detail are the
 * draft Xander approved word for word that day ("Approve as drafted"), and `todo.aboutDetail` was
 * approved the same day ("I also approve no photo beside the about story").
 *
 * `{template}`, `{n}`, `{given}` and `{total}` are filled in; the rest is literal.
 */
export const PHOTO_WORDS = {
  stepLabel: 'Photos',
  title: 'Photos',
  intro: 'Every place the {template} template shows a photo. Upload the client\'s own. Only the home hero keeps a stock stand-in while it\'s empty, and it stays on Still to do. Every other place shows nothing until there\'s a photo.',
  /** 2026-12-20: what to ask the client for, under the intro. */
  shotList: 'Ask the client for these, taken on a phone in daylight: themselves, the crew or the truck, and three to six recent jobs with the town and the year of each.',

  hero: {
    title: 'Home hero',
    line: 'Behind the headline on the home page. One to five photos; they rotate in this order.',
    rules: 'Landscape 16:10 · at least 2048 px wide · JPEG, PNG, WebP, AVIF or GIF · up to 8 MB each',
    stockCaption: '{n} · Stock photo',
    /** S1: an uploaded hero photo's caption. */
    clientCaption: '{n} · Client photo',
    standInBadge: 'STAND-IN',
    upload: 'Upload photos',
    drop: 'or drop them here',
  },
  /** M1 to M4: the nav's mark (images.nav.logoImage). Approved word for word, 2026-11-19. */
  monogram: {
    title: 'Monogram',
    line: 'In the nav, beside the business name, and in the footer when there\'s no wordmark. Without one, the nav shows the name alone.',
    rules: 'Square · at least 256 px · SVG, or PNG with a clear background · up to 8 MB',
    upload: 'Upload monogram',
  },
  /** W1 to W4: the footer's name (images.footer.logoImage, the place called 'logo'). Approved word for word, 2026-11-19. */
  wordmark: {
    title: 'Wordmark',
    line: 'In the footer, in place of the business name. Without one, the footer shows the name as text, beside the monogram if there is one.',
    rules: 'Wide, up to 5:1 · at least 600 px wide · SVG, or PNG with a clear background · up to 8 MB',
    upload: 'Upload wordmark',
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
    /** S3: a service's page-photo cell after an upload. */
    clientPhoto: 'Client photo',
    jobPhotos: 'Job photos ›',
    more: 'Show {n} more services',
  },
  /** 2026-12-20: the owner's photo (images.owner.portrait). */
  owner: {
    title: 'Owner photo',
    line: 'Beside the owner\'s name on the home page and in About. Without one, the name shows alone.',
    rules: 'Portrait 4:5 · at least 1200 px wide · up to 8 MB',
  },
  /** 2026-12-20: the crew at work, or the truck (images.crew.photo). */
  crew: {
    title: 'Crew or truck',
    line: 'The crew at work, or the truck with the business name on it. Without one, no crew photo shows.',
    rules: 'Landscape 3:2 · at least 1536 px wide · up to 8 MB',
  },
  /** S4: the About photo place, on templates that show one. */
  about: {
    title: 'About photo',
    line: 'Beside the story in the About section.',
    rules: 'Portrait 4:5 · at least 1536 px wide · up to 8 MB',
  },
  reviews: {
    title: 'Review photos',
    line: 'Beside each review. Without one, the reviewer\'s initials show.',
    rules: 'Square · at least 256 px · up to 8 MB',
    add: 'Add photo',
  },

  /** Chips on a place. S2, "Given": the chip and rail value once the hero, monogram, wordmark or About photo is the client's. */
  stockStandIn: 'Stock stand-in',
  given: 'Given',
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

  /** S5: the Services step's last button, now that Photos follows Services. */
  servicesNext: 'Next: Photos',

  /** Still to do's Photos column. */
  todo: {
    column: 'Photos',
    heroLabel: 'Home hero',
    heroDetail: 'Stock stand-in. Not given: the client\'s own photo.',
    /** M5 and W5 (2026-11-19). */
    monogramLabel: 'Monogram',
    monogramDetail: 'The nav shows the business name alone.',
    wordmarkLabel: 'Wordmark',
    wordmarkDetail: 'The footer shows the business name as text, beside the monogram if there is one.',
    servicesLabel: 'Service photos',
    servicesDetail: '{given} of {total} services have a photo of their own. Their pages show no photo until they do.',
    /** 2026-12-20. */
    ownerLabel: 'Owner photo',
    ownerDetail: 'The owner\'s name shows without a face.',
    crewLabel: 'Crew or truck',
    crewDetail: 'No crew or truck photo on the site.',
    /** Approved by Xander, 2026-12-20: the About photo is no longer a stand-in. */
    aboutDetail: 'No photo beside the About story.',
  },
} as const;

/** Fill `{name}` holes. */
export function fill(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
