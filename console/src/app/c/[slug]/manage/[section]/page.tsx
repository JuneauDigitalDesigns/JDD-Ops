import { notFound, redirect } from 'next/navigation';
import { getManageClient, isManageable, SLUG_RE } from '@/lib/manageSites';
import { getOnboardingGate } from '@/lib/onboardingGate';
import AwaitingOnboarding from '@/components/manage/AwaitingOnboarding';
import { DEFAULT_SECTION, findSection, MANAGE_SECTIONS, renamedSectionHref } from '@/lib/manageSections';
import { getPendingOnboardRecord, buildPendingClientContext, pendingKvConfigured } from '@/lib/pendingKv';
import OverviewSection from '@/components/manage/OverviewSection';
import EnvironmentSection from '@/components/manage/EnvironmentSection';
import DeploymentsSection from '@/components/manage/DeploymentsSection';
import DomainSection from '@/components/manage/DomainSection';
import VoiceAgentSection from '@/components/manage/VoiceAgentSection';
import MessagingSection from '@/components/manage/MessagingSection';
import { loadA2pEnums } from '@/lib/a2pChain';
import PortalSection from '@/components/manage/PortalSection';
import AgreementSection from '@/components/manage/AgreementSection';
import FeaturedSection from '@/components/manage/FeaturedSection';
import DangerSection from '@/components/manage/DangerSection';
import SearchSection from '@/components/manage/SearchSection';
import SectionPlaceholder from '@/components/manage/SectionPlaceholder';

/**
 * The stage. One dynamic [section] segment rather than five named folders, so the plan
 * gate and the unknown-section case each live in exactly one place.
 *
 * Two different failure modes, deliberately handled differently:
 *   - A section that exists but not for this plan (voice-agent on a starter client)
 *     REDIRECTS to Overview. It's a real section and the operator followed a stale link;
 *     bouncing them to the client's landing page is more useful than a dead end.
 *   - A section that doesn't exist at all 404s.
 */
export default async function ManageSectionPage({
  params,
  searchParams,
}: {
  params: { slug: string; section: string };
  searchParams?: { site?: string | string[] };
}) {
  if (!SLUG_RE.test(params.slug)) notFound();

  // A renamed section (agreement → terms) keeps its old URL working, ?site= included.
  const renamed = renamedSectionHref(params.slug, params.section, searchParams?.site);
  if (renamed) redirect(renamed);

  let ctx = await getManageClient(params.slug);

  // Same marking the manage layout does; see there for why it is a copy of the cached context.
  if (ctx && ctx.sites.length > 0 && !isManageable(ctx)) {
    const gate = await getOnboardingGate(ctx);
    if (!gate.onboarded) ctx = { ...ctx, awaitingOnboarding: { email: gate.email } };
  }

  if (!ctx || ctx.sites.length === 0) {
    if (!pendingKvConfigured()) notFound();
    try {
      const pending = await getPendingOnboardRecord(params.slug);
      if (!pending) notFound();
      ctx = buildPendingClientContext(pending);
    } catch {
      notFound();
    }
  }

  const section = findSection(ctx.plan, ctx.isWebOnly, params.section);
  if (!section) {
    const known = MANAGE_SECTIONS.some((s) => s.id === params.section);
    if (known) redirect(`/c/${params.slug}/manage/${DEFAULT_SECTION}`);
    notFound();
  }

  // Pending-onboarding clients (KV-only, no disk yet): Overview shows the reminder card;
  // every other section is locked until the wizard is submitted.
  if (ctx.pendingOnboarding && section.id !== 'overview') {
    return (
      <SectionPlaceholder
        title={`${section.label} unavailable`}
        message="This section becomes available once the client completes onboarding."
      />
    );
  }

  // A converted lead still waiting on the agency-site onboarding: Overview is the welcome-email
  // card, and everything else is locked until they finish.
  if (ctx.awaitingOnboarding) {
    if (section.id === 'overview') return <AwaitingOnboarding />;
    return (
      <SectionPlaceholder
        title={`${section.label} unavailable`}
        message="This section becomes available once the client completes onboarding on the agency site."
      />
    );
  }

  // Each section owns its own layout width and its own data fetching — they have very
  // different shapes (a 900px form column vs a tile grid), so a shared wrapper here would
  // just be something each one fights.
  switch (section.id) {
    case 'overview':
      return <OverviewSection />;
    case 'environment':
      return <EnvironmentSection />;
    case 'deployments':
      return <DeploymentsSection />;
    case 'domain':
      return <DomainSection />;
    case 'voice-agent':
      return <VoiceAgentSection />;
    case 'search':
      return <SearchSection />;
    case 'messaging':
      // The enums are loaded HERE, server-side, from the ops root and handed down as props —
      // a client component cannot import lib/a2p-identity.js, and a copy would drift.
      return <MessagingSection enums={await loadA2pEnums()} />;
    case 'portal':
      return <PortalSection />;
    case 'terms':
      return <AgreementSection />;
    case 'featured':
      return <FeaturedSection />;
    case 'danger':
      return <DangerSection />;
  }
}
