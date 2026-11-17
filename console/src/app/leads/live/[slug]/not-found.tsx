import Link from 'next/link';
import { PREVIEW_TAB } from '@/lib/lead-sales-ui-copy';

/** /leads/live/{slug} with no lead behind it: say so plainly, never show another lead. */
export default function LeadPreviewNotFound() {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-3 px-6 py-16">
      <h1 className="font-display text-2xl font-bold">{PREVIEW_TAB.notFoundTitle}</h1>
      <p className="text-sm text-fg2">{PREVIEW_TAB.notFoundBody}</p>
      <Link href="/leads/live" className="text-sm text-fg2 underline underline-offset-2">{PREVIEW_TAB.back}</Link>
    </div>
  );
}
