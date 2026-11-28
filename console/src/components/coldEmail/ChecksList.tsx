'use client';
// The send checklist (lib/coldEmail/guards.ts): green, red for a blocking failure, amber for a warning.
import { Check as CheckIcon, Warning, X } from '@phosphor-icons/react';
import type { Check } from '@/lib/coldEmail/guards';

export default function ChecksList({ checks }: { checks: Check[] }) {
  return (
    <ul className="m-0 flex list-none flex-col p-0" data-cold-checks="">
      {checks.map((c) => {
        const tone = c.ok ? 'var(--ok)' : c.blocking ? 'var(--danger)' : 'var(--warn)';
        return (
          <li key={c.id} data-check={c.id} data-ok={c.ok ? '1' : '0'} className="grid grid-cols-[20px_1fr] gap-2 border-b py-[7px] text-[13px]" style={{ borderColor: 'var(--rule-weak)' }}>
            <span className="mt-[1px] grid h-[18px] w-[18px] place-items-center rounded-full text-white" style={{ background: tone }}>
              {c.ok ? <CheckIcon size={11} weight="bold" /> : c.blocking ? <X size={11} weight="bold" /> : <Warning size={11} weight="bold" />}
            </span>
            <span>
              {c.label}
              {c.detail && <small className="block text-[12px] text-fg3">{c.detail}</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
