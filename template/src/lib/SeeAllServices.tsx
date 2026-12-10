'use client';
// The home page's way to the rest of the services (Xander, 2026-12-09): a services section shows
// HOME_SERVICES[component] of them on the home page (lib/sectionCaps.ts), and when the client has
// more, this button to /services follows. Nothing when every service already shows. The words are
// a DRAFT (PAGER_WORDS.allServices). The section gives the look in `className`.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/section-caps.test.mjs).
import { ArrowRight } from '@phosphor-icons/react';
import { PAGER_WORDS } from '@/lib/sectionCaps';

export function SeeAllServices({ more, className = '', wrap }: { more: number; className?: string; wrap?: string }) {
  if (!more) return null;
  const link = (
    <a
      href="/services"
      className={`group inline-flex items-center gap-2 font-semibold transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] ${className}`}
    >
      {PAGER_WORDS.allServices(more)}
      <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px] motion-reduce:transition-none" />
    </a>
  );
  return wrap === undefined ? link : <div className={wrap}>{link}</div>;
}
