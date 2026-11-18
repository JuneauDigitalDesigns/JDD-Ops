import Link from 'next/link';
import { notFound } from 'next/navigation';
import { leadQueueConfigured, listLeads } from '@/lib/leadQueue';
import { leadSlugs, previewHref, resolveLeadSlug } from '@/lib/leadSlug';
import { withSanitizedNotes } from '@/lib/notesSanitize';
import { PREVIEW_TAB } from '@/lib/lead-sales-ui-copy';
import LeadPreviewPage from '@/components/leads/preview/LeadPreviewPage';

/**
 * A lead's site preview in its own tab (Xander, 2026-11-18): /leads/live/{slug}, opened by the board's
 * Site preview window's "Preview site". The slug and its rules are lib/leadSlug.ts: it never shows the wrong lead.
 * A name several leads share lists them instead of guessing; an address no lead has is not found.
 * Console only, like every route here (127.0.0.1).
 */
export const dynamic = 'force-dynamic';

export default async function LeadPreviewRoute({ params }: { params: { slug: string } }) {
  if (!leadQueueConfigured()) notFound();
  const leads = await listLeads().catch(() => null);
  if (!leads) notFound();
  const slug = decodeURIComponent(params.slug);
  const match = resolveLeadSlug(leads, slug);
  if (match.kind === 'none') notFound();
  if (match.kind === 'lead') return <LeadPreviewPage lead={withSanitizedNotes(match.lead)} />;

  // Several leads answer to this address: list them, each with its own address.
  const slugs = leadSlugs(leads);
  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-4 px-6 py-12">
      <h1 className="font-display text-2xl font-bold">{PREVIEW_TAB.sharedTitle(match.leads.length)}</h1>
      <p className="text-sm text-fg2">{PREVIEW_TAB.sharedBody}</p>
      <ul className="flex flex-col gap-2">
        {match.leads.map((l) => (
          <li key={l.id}>
            <Link href={previewHref(slugs.get(l.id) ?? slug)} className="block rounded-[10px] border border-rule px-4 py-3 hover:border-[var(--accent)]">
              <span className="block font-semibold">{l.businessName}</span>
              <span className="text-xs text-fg3">
                {[l.name, l.phone, l.mainTown].filter(Boolean).join(' · ')}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/leads/live" className="text-sm text-fg2 underline underline-offset-2">{PREVIEW_TAB.back}</Link>
    </div>
  );
}
