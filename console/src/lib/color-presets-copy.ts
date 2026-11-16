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
