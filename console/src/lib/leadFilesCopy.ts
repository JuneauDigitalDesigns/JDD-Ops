/**
 * The words of the lead card's Files list (2026-11-18). NEW UI strings, listed in the PR. Console
 * only: the operator sees them, never a client. Neutral wording: labels and statements. No dashes.
 *
 * CLIENT-SAFE.
 */
export const FILES_UI = {
  heading: 'Files',
  attach: 'Attach files',
  hint: 'PDF, images, Word, Excel, PowerPoint, text or CSV. Up to 25 MB each, 10 MB for an image.',
  none: 'No files yet.',
  uploading: 'Uploading…',
  open: 'Open',
  download: 'Download',
  remove: 'Remove',
  cancel: 'Cancel',
  confirmRemove: (name: string) => `Remove ${name}? This can't be undone.`,
  errors: {
    type: 'That file type isn’t kept on a lead.',
    'image-only': 'That file type isn’t kept on a lead.',
    size: 'That file is over the limit: 25 MB, or 10 MB for an image.',
    count: 'This lead already holds 50 files.',
    failed: 'That file couldn’t be added.',
    removeFailed: 'That file couldn’t be removed.',
  } as Record<string, string>,
} as const;

/** "840 KB", "3.2 MB": the size as the list shows it. */
export function fileSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
