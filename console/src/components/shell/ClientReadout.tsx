'use client';

import { useClient } from '@/components/client/ClientProvider';
import { Warning } from '@phosphor-icons/react';
import { PENDING_ONBOARDING_LABEL, WAITING_ON_FORM } from '@/lib/onboardingFormState';
import { ReadoutSlot } from './slots';
import LifecycleSpine from '@/components/client/LifecycleSpine';
import SiteBuildChip from './SiteBuildChip';

/**
 * The CONTEXT zone: which client you're working on, stated once and never again.
 *
 * ── Deliberately inert ──────────────────────────────────────────────────────────────────
 * Nothing in here is clickable — not the slug, not the status dot. The bar's rule is that
 * the left navigates and the right past the hairline is utilities; a lone link buried in
 * the middle of a read-only cluster is exactly the kind of thing that made the old bar
 * confusing. Switching clients is ⌘K or the mark.
 *
 * ── Deliberately not badges ─────────────────────────────────────────────────────────────
 * PlanChip and StatusBadge both render pills. Pills read as interactive and carry weight,
 * and this cluster's whole job is to be legible without competing with the controls to its
 * left. So plan and status render as plain .meta text here. Both components survive
 * unchanged on the client cards, where a pill IS the right call
 * because it's the primary thing in its row.
 *
 * The one non-text element is the status dot, which is doing real work: color-coded state
 * is scannable at a glance in a way a word never is.
 */

// The disk-status label map moved into LifecycleSpine, which owns this cluster now and
// uses it only as the fallback for a client with no record. Keeping a second copy here
// would be one more place for the two lifecycle vocabularies to drift apart.

export default function ClientReadout() {
  const { ctx } = useClient();

  return (
    <ReadoutSlot>
      {/* The one exception to "inert": a trade mockup holding a lead shows its Site build chip
          here, which opens the live link, the lead and Clear mockup (approved 2026-11-27). It
          renders nothing anywhere else. */}
      <SiteBuildChip />
      {/* A funnel client whose onboarding form hasn't arrived from the agency site: on every page of
          the client, Build included (lib/onboardingFormState.ts). It clears itself when the form
          arrives, and blocks nothing. */}
      {ctx.onboardingForm === 'waiting' && (
        <span
          role="status"
          data-onboarding-form-chip=""
          title={WAITING_ON_FORM}
          className="mr-2 flex shrink-0 items-center gap-1 text-xs font-medium"
          style={{ color: 'var(--warn)' }}
        >
          <Warning size={12} weight="fill" />
          {PENDING_ONBOARDING_LABEL}
        </span>
      )}
      {/* aria-hidden: the bar's <title> and the page heading already name the client, and
          a screen reader announcing "arthur-plumbing growth live" on every navigation is
          noise. This is a visual convenience. */}
      <div className="flex min-w-0 items-center gap-2 pr-1" aria-hidden>
        <span className="meta truncate" title={ctx.brandName} style={{ color: 'var(--fg-2)' }}>
          {ctx.slug}
        </span>

        <Dot />
        <span className="meta shrink-0">{ctx.plan}</span>

        <Dot />
        {/* The lifecycle stage, which SUPERSEDES the disk status this used to render.
            detectedStatus only knows what's on disk; the stage is derived from disk, the
            portal record, Stripe and breakage history. Showing both would put two competing
            answers a few pixels apart — the exact disagreement the client record exists to
            resolve. LifecycleSpine falls back to the disk status when a client has no
            record yet, which is honest: for those, disk really is all we know. */}
        <LifecycleSpine />
      </div>
    </ReadoutSlot>
  );
}

/** Separator. A middot rather than a rule — three hairlines in one cluster reads as a table. */
function Dot() {
  return (
    <span className="shrink-0 select-none text-fg3/50" style={{ fontSize: 11 }}>
      ·
    </span>
  );
}
