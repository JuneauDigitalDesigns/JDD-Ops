'use client';

import { useEffect, useState } from 'react';
import { useSearchParams, useSelectedLayoutSegment } from 'next/navigation';
import type { Icon } from '@phosphor-icons/react';
import {
  MagnifyingGlass,
  ArrowSquareOut,
  Gauge,
  Globe,
  Lock,
  Microphone,
  ChatCircleText,
  FileText,
  Quotes,
  RocketLaunch,
  Sliders,
  UserCircle,
  Warning,
} from '@phosphor-icons/react';
import NavRail from '@/components/shell/NavRail';
import RailRow from '@/components/shell/RailRow';
import { sectionsForPlan, type ManageSection } from '@/lib/manageSections';
import { useManage } from './ManageContext';

/**
 * The /manage section list. Thin: <NavRail> owns the shell and <RailRow> owns the row, so
 * this file is only the manage-specific parts — the icon map, the plan gate, and carrying
 * ?site= across links.
 *
 * Lives in the [slug] layout, so it does NOT remount when you move between sections. The
 * active row comes from the URL segment rather than from state, which is what makes that
 * work.
 *
 * The identity header this used to open with (brandName at text-2xl, slug, live URL) is
 * gone — see NavRail. The live URL survives in the rail footer.
 */

const ICONS: Record<ManageSection['icon'], Icon> = {
  gauge: Gauge,
  sliders: Sliders,
  rocket: RocketLaunch,
  globe: Globe,
  microphone: Microphone,
  chat: ChatCircleText,
  portal: UserCircle,
  terms: FileText,
  warning: Warning,
  quotes: Quotes,
  search: MagnifyingGlass,
};

export default function ManageRail({
  /** Per-section attention markers, e.g. { environment: 2 } for 2 drifted keys. */
  badges = {},
}: {
  badges?: Partial<Record<ManageSection['id'], number>>;
}) {
  const { ctx, domains, site: viewedSite } = useManage();
  const active = useSelectedLayoutSegment();
  const params = useSearchParams();

  // Pages that need JDD on the Search item (2026-11-14): paused by the client, facts received,
  // or no reply in 14 days. A number only; it disappears on 0 or any failure.
  const [searchCount, setSearchCount] = useState(0);
  useEffect(() => {
    if (ctx.pendingOnboarding || ctx.awaitingOnboarding) return;
    let live = true;
    fetch(`/api/manage/search-console/attention?slug=${encodeURIComponent(ctx.slug)}&site=${encodeURIComponent(viewedSite.slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ count?: number }>) : { count: 0 }))
      .then((j) => live && setSearchCount(Number(j.count) || 0))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [ctx.slug, ctx.pendingOnboarding, ctx.awaitingOnboarding, viewedSite.slug, active]);
  const allBadges = searchCount > 0 ? { ...badges, search: searchCount } : badges;

  // Both kinds of not-yet-onboarded client get the same rail: Overview open, the rest locked,
  // no Danger row (there is no infrastructure to tear down).
  const isPending = Boolean(ctx.pendingOnboarding || ctx.awaitingOnboarding);
  const allSections = sectionsForPlan(ctx.plan, ctx.isWebOnly);
  const sections = allSections.filter((s) => !s.danger);
  const dangerSection = allSections.find((s) => s.danger);
  // Carry ?site= across section links so the enterprise selection survives navigation.
  const site = params.get('site');
  const qs = site ? `?site=${encodeURIComponent(site)}` : '';

  // From Vercel, not from seo.canonical — that field is a placeholder until someone fills
  // it in, and linking to it sent you to a domain the client never owned.
  //
  // Not shown for a client still waiting on onboarding: its site.ts is a vertical preset, so
  // the canonical is a placeholder like yourhvaccompany.com, and there is no site to link to.
  const liveUrl = ctx.awaitingOnboarding ? null : domains.liveUrl;
  const unverifiedUrl = domains.source === 'canonical';

  return (
    <NavRail
      label="Manage sections"
      footer={
        liveUrl ? (
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            title={
              unverifiedUrl
                ? "Couldn't reach Vercel — this is what site.ts claims, which may be a placeholder."
                : liveUrl
            }
            className="meta flex w-fit items-center gap-1.5 transition-colors hover:text-accent"
          >
            <span className="truncate">{liveUrl.replace(/^https?:\/\//, '')}</span>
            {unverifiedUrl && <span style={{ color: 'var(--warn)' }}>?</span>}
            <ArrowSquareOut size={11} className="shrink-0" />
          </a>
        ) : undefined
      }
    >
      {sections.map((section) => {
        const SectionIcon = ICONS[section.icon];
        const isActive = active === section.id;
        const locked = isPending && section.id !== 'overview';
        return (
          <RailRow
            key={section.id}
            label={section.label}
            leading={<SectionIcon size={15} weight={isActive ? 'fill' : 'regular'} />}
            trailing={locked ? <Lock size={11} style={{ color: 'var(--fg-3)' }} /> : undefined}
            active={isActive}
            href={`/c/${ctx.slug}/manage/${section.id}${qs}`}
            badge={allBadges[section.id]}
          />
        );
      })}

      {/* Danger renders last and set apart by a rule — NavRail's children wrapper isn't a
          stretched flex container, so there's no true "pin to the bottom" available here
          without reaching into that shared component (also used by the onboarding rail).
          Last + a visibly different rule + a danger-toned icon is enough separation without
          touching shared layout for one row. */}
      {dangerSection && !isPending && (
        <div className="mt-2 flex flex-col border-t pt-1" style={{ borderColor: 'var(--danger)' }}>
          <RailRow
            label={dangerSection.label}
            leading={
              <Warning
                size={15}
                weight={active === dangerSection.id ? 'fill' : 'regular'}
                style={{ color: 'var(--danger)' }}
              />
            }
            active={active === dangerSection.id}
            href={`/c/${ctx.slug}/manage/${dangerSection.id}${qs}`}
          />
        </div>
      )}
    </NavRail>
  );
}
