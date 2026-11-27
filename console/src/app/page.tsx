import HubView from '@/components/hub/HubView';

/**
 * The console's front door: one card per section, then the briefing as a strip (Needs attention,
 * Money). See components/hub/HubView for how it got here and what it reads. /briefing redirects
 * here; the roster is at /clients, leads at /leads, and so on, and the bar's breadcrumb (see
 * components/shell/Breadcrumbs) carries you back.
 */
export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    // A stable scrollbar gutter: the page grows past the window once the briefing arrives, and a
    // scrollbar appearing then would narrow the page and shift the centred column left.
    <div className="onboard-chrome h-full overflow-y-auto [scrollbar-gutter:stable]">
      <div className="dotfield" aria-hidden />
      <HubView />
    </div>
  );
}
