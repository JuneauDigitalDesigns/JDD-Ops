/**
 * The Notes editor's words (2026-11-16). NEW UI strings, listed in the PR. The placeholder is the
 * card's existing one, unchanged.
 */
export const NOTES_UI = {
  label: 'Notes',
  placeholder: "What you learned, what you promised, what's next.",
  toolbar: 'Formatting',
  style: 'Paragraph style',
  normal: 'Normal text',
  heading: 'Heading',
  subheading: 'Subheading',
  font: 'Font',
  defaultFont: 'Default font',
  size: 'Text size',
  defaultSize: 'Default size',
  bold: 'Bold (Ctrl+B)',
  italic: 'Italic (Ctrl+I)',
  underline: 'Underline (Ctrl+U)',
  bullets: 'Bulleted list',
  numbers: 'Numbered list',
  link: 'Link',
  linkAddress: 'Link address',
  linkPlaceholder: 'https://',
  applyLink: 'Apply',
  removeLink: 'Remove link',
  clear: 'Clear formatting',
  // Images dropped or pasted into a note (2026-11-18). NEW UI strings, listed in the PR.
  imageAdding: 'Adding image…',
  // The full-screen image preview (2026-11-18): its X's hidden label, and the preview's own hidden
  // label when the image has no name. NEW UI strings, listed in the PR.
  closeImage: 'Close',
  imagePreview: 'Image preview',
  imageErrors: {
    type: 'Only PNG, JPEG, WebP or GIF images go in notes.',
    'image-only': 'Only PNG, JPEG, WebP or GIF images go in notes.',
    size: 'That image is over 10 MB.',
    count: 'This lead already holds 50 files.',
    failed: 'That image couldn’t be added.',
  } as Record<string, string>,
} as const;
