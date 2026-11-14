/**
 * Client-sent facts in the console intake (Xander, 2026-11-14; boards W60 to W130, the hand-over to
 * intake-wizard). When JDD approves a town or town + service page that needs facts, the client sends
 * photos, verbatim reviews and job descriptions from the portal wizard (Search Console session). They
 * arrive here tagged "Client" (W130) and never publish by themselves: the operator keeps or removes
 * each one before any export.
 *
 * The agency stores one record per page at `jdd:seo:clientfacts:v1:{acctScope}:{siteSlug}:{proposalId}`
 * (server side: lib/clientFactsStore.ts). The console writes back ONLY `status` and `decidedAt` per
 * item, and never deletes: the Search Console job counts what is pending or accepted to update the
 * client's notice, and a removal (W92) is what takes the count down.
 *
 * Keeping imports the item like the operator's own fact: a photo becomes a job photo with its town and
 * service (it then counts toward the town page, areaPageFacts), a review becomes a testimonial marked
 * `source: 'client'` with no invented rating. A job description has no field in content yet, so
 * keeping one records the decision and writes nothing.
 *
 * Pure: no React, no server. The UI and the tests import it.
 */
import { canonicalTown, serviceSlugs } from '@jdd/schema';
import type { SiteContent } from '@/data/site';

export type FactStatus = 'pending' | 'accepted' | 'rejected';
type Decision = { status: FactStatus; decidedAt?: string; addedAt: string };

export type ClientPhoto = Decision & { id: string; url: string; filename: string; alt: string; town: string; service: string | null };
export type ClientReview = Decision & { id: string; text: string; name: string | null; town: string; service: string | null; verbatim: true };
export type ClientJob = Decision & { id: string; text: string; town: string; service: string | null };

export type ClientFactsRecord = {
  v: 1;
  proposalId: string;
  siteSlug: string;
  town: string;
  service: string | null;
  updatedAt: string;
  submittedAt: string | null;
  photos: ClientPhoto[];
  reviews: ClientReview[];
  jobs: ClientJob[];
};

export type FactKind = 'photo' | 'review' | 'job';
export type ClientFactItem =
  | ({ kind: 'photo'; proposalId: string } & ClientPhoto)
  | ({ kind: 'review'; proposalId: string } & ClientReview)
  | ({ kind: 'job'; proposalId: string } & ClientJob);

const ORDER: Record<FactStatus, number> = { pending: 0, accepted: 1, rejected: 1 };

/** Every item across the site's records: the ones waiting for a decision first, then the decided
 *  ones, each in the order the client sent them. */
export function clientFactItems(records: readonly ClientFactsRecord[]): ClientFactItem[] {
  const out: ClientFactItem[] = [];
  for (const r of records) {
    for (const p of r.photos ?? []) out.push({ kind: 'photo', proposalId: r.proposalId, ...p });
    for (const v of r.reviews ?? []) out.push({ kind: 'review', proposalId: r.proposalId, ...v });
    for (const j of r.jobs ?? []) out.push({ kind: 'job', proposalId: r.proposalId, ...j });
  }
  return out
    .map((it, n) => ({ it, n }))
    .sort((a, b) => ORDER[a.it.status] - ORDER[b.it.status] || a.n - b.n)
    .map(({ it }) => it);
}

/** The image urls of the client's photos that were kept, so a kept photo still shows "Client". */
export function clientPhotoUrls(records: readonly ClientFactsRecord[]): Set<string> {
  return new Set(records.flatMap((r) => (r.photos ?? []).filter((p) => p.status === 'accepted').map((p) => p.url)));
}

function serviceName(content: SiteContent, slug: string | null): string {
  if (!slug) return '';
  const i = serviceSlugs(content).indexOf(slug);
  return i >= 0 ? (content.services?.items?.[i]?.t ?? '').trim() : '';
}

type Project = SiteContent['work']['projects'][number] & { town?: string; service?: string };
type Review = SiteContent['testimonials']['items'][number] & { town?: string };

/** A kept photo as a job photo: the onboarding photo shape, tagged with its town and service. */
export function photoToProject(p: ClientPhoto, content: SiteContent): Project {
  const town = canonicalTown(content, p.town);
  const name = serviceName(content, p.service);
  const caption = p.alt?.trim() || [name, town].filter(Boolean).join(' in ') || 'Job photo';
  return {
    t: name,
    loc: town,
    yr: null,
    scope: name,
    size: '',
    caption,
    image: { url: p.url, alt: caption },
    ...(town ? { town } : {}),
    ...(p.service ? { service: p.service } : {}),
  };
}

/** A kept review as a testimonial: the client's words, from the client, with no rating invented. */
export function reviewToTestimonial(r: ClientReview, content: SiteContent): Review {
  const town = canonicalTown(content, r.town);
  return {
    q: r.text.trim(),
    a: (r.name ?? '').trim(),
    r: '',
    company: null,
    stars: 0,
    source: 'client',
    ...(r.service ? { service: r.service } : {}),
    ...(town ? { town } : {}),
  };
}

const blankReview = (t: Review | undefined) => !t || !String(t.q ?? '').trim();

/** The intake writes that keep one item: a job photo, a review (filling the first blank slot, as the
 *  Reviews step does), or nothing for a job description. */
export function keepWrites(content: SiteContent, item: ClientFactItem): Record<string, unknown> {
  if (item.kind === 'photo') {
    return { 'work.projects': [...(content.work?.projects ?? []), photoToProject(item, content)] };
  }
  if (item.kind === 'review') {
    const items = [...((content.testimonials?.items ?? []) as Review[])];
    const slot = items.findIndex(blankReview);
    items[slot >= 0 ? slot : items.length] = reviewToTestimonial(item, content);
    return { 'testimonials.items': items };
  }
  return {};
}

/** The record with one item decided. Only `status` and `decidedAt` change; null for an unknown item
 *  or a status other than accepted or rejected. */
export function decideItem(
  record: ClientFactsRecord,
  kind: FactKind,
  id: string,
  status: string,
  decidedAt: string,
): ClientFactsRecord | null {
  if (status !== 'accepted' && status !== 'rejected') return null;
  const key = kind === 'photo' ? 'photos' : kind === 'review' ? 'reviews' : kind === 'job' ? 'jobs' : null;
  if (!key) return null;
  const list = (record[key] ?? []) as Array<{ id: string }>;
  if (!list.some((x) => x.id === id)) return null;
  return { ...record, [key]: list.map((x) => (x.id === id ? { ...x, status, decidedAt } : x)) } as ClientFactsRecord;
}
