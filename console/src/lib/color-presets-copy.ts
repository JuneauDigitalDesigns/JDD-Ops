/**
 * The words of the Colors tab and drawer (sales preview and Studio).
 *
 * Approved word for word by Xander on 2026-11-15: mockup "Site Color Presets"
 * (claude.ai/artifact/MpvbkdK7fwxE5MmCfwScpN), strings S1 to S8. S9 to S28 are the preset names in
 * data/palette-presets.ts. The S-number of each line is in its comment. Don't reword any of them
 * without his sign-off, and don't put copy in the components.
 *
 * CLIENT-SAFE.
 */
export const COLORS = {
  tab: 'Colors', // S1
  heading: 'Colors', // S2
  line: 'Each preset sets the accent and the backgrounds together.', // S3
  templateDefault: 'Template default', // S4
  current: 'Current colors', // S5 (Studio only)
  currentLine: "This site's own colors. Not a preset.", // S6
  savedToLead: 'Saved to this lead. It carries over if they sign.', // S7 (sales drawer footer)
  close: 'Close colors', // S8 (screen-reader label)
} as const;

/**
 * The words of the Colors drawer's "From a logo" tab (Studio only). Xander approved the mockup
 * "Colors from a logo" on 2026-11-28 (claude.ai/artifact/6b4tSqxfpZWXu6a9cGdZHS: "Approve, build it");
 * the lines marked NEW were not in it and wait on his sign-off. The cost line was "about 2¢" in the
 * mockup; one recorded run used 506 input and 707 output tokens on Sonnet 5.5 (about 1¢), so it says 1¢.
 * The errors the route sends live in lib/palette-gen/generate.ts and the route (NEW).
 */
export const FROM_LOGO = {
  tabPresets: 'Presets',
  tabLogo: 'From a logo',
  tabsLabel: 'Colors source', // screen-reader label
  line: 'Pull colors from a logo and get three palettes made for this template.',
  imageLabel: 'Logo or brand image',
  imageHint: 'PNG, JPG, SVG, WebP',
  choose: 'Choose an image', // NEW (the empty box before any image)
  replace: 'Replace image',
  pick: 'Pick from logo',
  pickDone: 'Done picking',
  pickHint: 'Click the logo to take a color',
  unreadable: "This image can't be read here. Try a PNG or JPG.", // NEW
  colorsLabel: 'Colors in the image',
  colorsHint: 'share of the logo',
  background: 'Background, left out · click to include',
  backgroundOn: 'Background, included',
  byHand: 'Added by hand',
  picked: 'Picked from the logo',
  add: 'Add',
  addLabel: 'Add a color by hex', // screen-reader label
  chooseLabel: 'Choose a color', // screen-reader label
  remove: (hex: string) => `Remove ${hex}`, // screen-reader label
  noteLabel: 'What to aim for',
  noteHint: 'optional',
  // The note steers the model, so this says it can hold do's and don'ts (Xander approved, 2026-11-30).
  noteHelp: "Say what to do and what to avoid: a colour to lead with, one to keep off the buttons, a direction like warm and bold. Backgrounds and text follow the colours you give.",
  generate: (n: number) => `Generate 3 palettes from ${n} color${n === 1 ? '' : 's'}`,
  cost: 'Claude Sonnet 5.5 · about 1¢ a run',
  title: (template: string) => `3 palettes for ${template}`,
  batch: (n: number) => `Batch ${n}`,
  // The batch-history window (Xander approved, 2026-11-30).
  batches: (n: number) => `Batches (${n})`,
  allBatches: (n: number) => `All ${n} palettes`,
  backToLatest: 'Back',
  // NEW (2026-12-15): batches are saved per client and shown on every template. Needs his OK.
  batchMadeFor: (n: number, template: string) => `Batch ${n} · made for ${template}`,
  batchFor: (n: number, template: string) => `Batch ${n} · ${template}`,
  adjustedHere: 'Adjusted for this template:',
  notHere: "Can't be made readable on this template.",
  notSaved: "This batch couldn't be saved, so it lasts only until you leave this client.",
  loadFailed: "The saved palettes couldn't be loaded. New ones still work.",
  regenerate: 'Regenerate',
  empty: 'Three palettes appear here, each shown on this template.', // NEW
  sending: (n: number) => `Sending the logo, ${n} color${n === 1 ? '' : 's'} and your note to Sonnet…`,
  short: (n: number) => `Only ${n} of 3 palettes passed the checks. Regenerate for more.`, // NEW
  pass: (n: number, of: number) => `${n} of ${of} pairs pass AA`,
  adjusted: (n: number) => `${n} color${n === 1 ? '' : 's'} adjusted`,
  fixedLead: 'Fixed before showing:',
  fixed: (slot: string, from: string, to: string, pair: string, before: string, after: string) =>
    `${slot} ${from} → ${to}. ${pair} read ${before}:1, now ${after}:1.`,
  pairs: 'Contrast pairs',
  pairPass: 'Pass',
  pairFail: 'Fail',
  use: 'Use these colors',
  onSite: 'On the site',
  from: 'From the logo:',
  // Was `… It shows as "Current colors" under Presets. …`; that stopped being true when D2 was answered
  // (2026-11-28: the site keeps the palette's name), so the middle sentence is gone. Needs his OK.
  applied: (name: string) => `${name} is on the site. Undo puts the old colors back.`,
} as const;
