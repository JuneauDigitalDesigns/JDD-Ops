/**
 * A placeholder bar the size of the text or control it stands in for (Xander, 2026-11-27: no
 * layout shift while loading). A page draws its structure at once with these in the places data
 * will go, then fills the same places, so nothing moves when the data arrives.
 *
 * Pulses gently, and holds still under reduced motion. Hidden from assistive tech: the region that
 * owns it says it is loading (`aria-busy`).
 */
export default function Skeleton({
  w = '100%',
  h = 10,
  className = '',
  radius = 999,
}: {
  w?: number | string;
  h?: number | string;
  className?: string;
  radius?: number;
}) {
  return (
    <span
      aria-hidden
      data-skeleton=""
      className={`inline-block max-w-full align-middle motion-safe:animate-pulse ${className}`}
      style={{ width: w, height: h, borderRadius: radius, background: 'var(--surface-2)' }}
    />
  );
}
