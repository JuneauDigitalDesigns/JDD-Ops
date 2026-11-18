/**
 * The Business Profile report's three requests from the browser, in one place, so a test can count
 * them with a fake fetch (the console has no DOM test environment).
 *
 *   loadPreview  GET  api/onboard/gbp-report        what the step shows when it opens: no Google call
 *   generate     POST api/onboard/gbp-report/run    the report itself: the only path that calls Google
 *   pin          POST api/onboard/gbp-report        keep or forget a place ID: no Google call
 *
 * GbpReport.tsx calls loadPreview when it mounts and after a pin, and generate only from its
 * Generate report and Check again buttons (Xander, 2026-11-18: opening the step used to run the
 * report, so every visit after the ten-minute cache billed a Place Details call).
 */
import type { ReportItem } from '@/lib/gbpReport';

export interface GbpPreview {
  ran: false;
  keySet: boolean;
  query: string;
  placeId: string | null;
  pinned: boolean;
  items: ReportItem[];
  later: string[];
  error?: string;
}

export interface GbpRun {
  ran: true;
  keySet: boolean;
  checked: boolean;
  reason: string | null;
  found: boolean;
  query: string;
  placeId: string | null;
  pinned: boolean;
  profile: { placeId: string; name: string | null; address: string | null; mapsUri: string | null } | null;
  items: ReportItem[];
  later: string[];
  error?: string;
}

export const GBP_PREVIEW_PATH = '/api/onboard/gbp-report';
export const GBP_RUN_PATH = '/api/onboard/gbp-report/run';

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export function gbpReportActions(fetchImpl: FetchLike, slug: string, site: string) {
  const json = { 'Content-Type': 'application/json' };
  return {
    async loadPreview(): Promise<GbpPreview> {
      const qs = new URLSearchParams({ slug, site }).toString();
      const res = await fetchImpl(`${GBP_PREVIEW_PATH}?${qs}`, { cache: 'no-store' });
      return (await res.json()) as GbpPreview;
    },
    async generate(): Promise<GbpRun> {
      const res = await fetchImpl(GBP_RUN_PATH, { method: 'POST', headers: json, body: JSON.stringify({ slug, site }) });
      return (await res.json()) as GbpRun;
    },
    async pin(placeId: string | null): Promise<{ ok?: boolean; error?: string }> {
      const res = await fetchImpl(GBP_PREVIEW_PATH, { method: 'POST', headers: json, body: JSON.stringify({ slug, site, placeId }) });
      return (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    },
  };
}

/** What a run will ask Google, in one line, before anything is asked. */
export function plannedRun(p: Pick<GbpPreview, 'keySet' | 'placeId' | 'pinned' | 'query'>): string {
  if (!p.keySet) return 'GOOGLE_PLACES_API_KEY is not set in jdd-ops/.env, so the report can’t run.';
  if (p.placeId && p.pinned) return `Will read the pinned listing, place ID ${p.placeId}.`;
  if (p.placeId) return `Will read the listing an earlier run found, place ID ${p.placeId}.`;
  if (p.query) return `Will search Google for “${p.query}”.`;
  return 'The intake has no business name to search for.';
}
