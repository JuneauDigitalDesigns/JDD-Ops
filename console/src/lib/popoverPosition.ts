/**
 * Where a fixed-position popover goes under its button, kept fully on screen.
 *
 * The Build Studio's Templates popover was placed at the button's left edge at up to 680px wide.
 * The button sits at the right of the toolbar, so the popover ran past the window's right edge
 * at any width where the button was within 680px of it, which is every normal window
 * (Xander, 2026-11-18).
 *
 * Rule: start under the button's left edge; if that overflows, align to the button's right edge
 * instead; then clamp inside the viewport with a margin. The width shrinks to fit a viewport
 * narrower than the preferred width plus both margins.
 */
export interface AnchorRect {
  left: number;
  right: number;
  bottom: number;
}

export function popoverPosition(
  anchor: AnchorRect,
  viewportWidth: number,
  preferredWidth: number,
  { gap = 6, margin = 12 }: { gap?: number; margin?: number } = {},
): { top: number; left: number; width: number } {
  const width = Math.max(0, Math.min(preferredWidth, viewportWidth - margin * 2));
  let left = anchor.left;
  if (left + width > viewportWidth - margin) left = anchor.right - width;
  left = Math.min(left, viewportWidth - margin - width);
  left = Math.max(left, margin);
  return { top: anchor.bottom + gap, left, width };
}
