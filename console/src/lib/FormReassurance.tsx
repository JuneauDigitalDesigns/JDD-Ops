// ─────────────────────────────────────────────────────────────────────────────
// FormReassurance — the client's own reassurance lines beside a form ("Same-day service", "Upfront
// pricing"): hero.frictionReducers under a hero's form, finalCta.frictionReducers by the closing one.
// Every template shows both lists (Xander, 2026-12-16: every feature works on every template); until
// 2026-12-19 four templates dropped one of them. Each line stays editable at its own index, blank lines
// are skipped and an empty list draws nothing. Every colour is a palette token.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib.
// ─────────────────────────────────────────────────────────────────────────────
import { Check } from '@phosphor-icons/react';
import { E } from '@/lib/editable';

export function FormReassurance({
  items,
  path,
  tone = 'light',
  className = '',
}: {
  items?: string[] | null;
  /** The list's content path, 'hero.frictionReducers' or 'finalCta.frictionReducers'. */
  path: string;
  /** 'light' on a light card, 'onInk' on a dark block. */
  tone?: 'light' | 'onInk';
  className?: string;
}) {
  const list = (items ?? []).map((f, i) => ({ f: typeof f === 'string' ? f.trim() : '', i })).filter((x) => x.f);
  if (list.length === 0) return null;
  return (
    <ul data-reassure="" className={`flex flex-wrap gap-x-4 gap-y-1.5 ${className}`}>
      {list.map(({ f, i }) => (
        <li key={i} className={`flex items-center gap-1.5 text-[13px] font-semibold leading-[1.3] ${tone === 'light' ? 'text-inkSoft' : 'text-onInk'}`}>
          <Check size={14} weight="bold" className={`shrink-0 ${tone === 'light' ? 'text-accent' : 'text-[color:var(--accent-2)]'}`} aria-hidden="true" />
          <E p={`${path}.${i}`}>{f}</E>
        </li>
      ))}
    </ul>
  );
}
