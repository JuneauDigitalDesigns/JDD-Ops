/**
 * The town facts drawer on the intake's Area & profiles step (2026-11-18): clicking a town under
 * "Town pages" opens a small wizard over the Town notes card, one step per kind of fact a town page
 * counts, with the town's progress towards a page of its own.
 *
 * The kinds and the threshold are @jdd/schema's area-page gate, never re-counted here (L4, L6, L9):
 *   - a job photo (work.projects) with an image, tagged to the town;
 *   - a real review (testimonials.items) with its words, tagged to the town;
 *   - a town note (extensions.townNotes) with an http(s) source link;
 * 3 facts of at least 2 kinds, and never the main city, whose page is the home page. There is no
 * other kind: anything else about a town (how long the client has worked there, a local permit
 * rule) counts only as a sourced note.
 *
 * Every change returns the whole list the wizard's edit layer stores, at the same paths the
 * Services, Reviews and Area steps write (`work.projects`, `testimonials.items`,
 * `extensions.townNotes`). So the draft, its site fingerprint and the export all see one edit
 * layer, and site.ts is never written from here.
 */
import {
  AREA_FACTS_MIN, AREA_KINDS_MIN,
  areaPageFacts, canonicalTown, isMainCity, qualifiesForAreaPage,
  type AreaFact,
} from '@jdd/schema';
import { townPageRows, addTownNote, type TownNote } from './intake-towns';
import { withPhotoTown } from './service-towns';
import { applyDraft, type ReviewDraft } from './review-draft';

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const arr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

type Project = { t: string; loc: string; yr: string | null; scope: string; size: string; caption: string; image?: { url: string; alt: string } | null; town?: string; service?: string };
type Review = { q: string; a: string; r: string; company?: string | null; stars: number; town?: string; source?: string; sourceUrl?: string };

/** The three kinds, in the drawer's step order. The kinds are the schema's own (AreaFact). */
export const TOWN_FACT_KINDS: readonly AreaFact[] = ['job', 'review', 'note'];

export interface TownProgress {
  town: string;
  /** Facts the gate counts for this town, and how many of each kind. */
  facts: number;
  jobs: number;
  reviews: number;
  notes: number;
  /** The kinds it has (the schema's `have`). */
  have: AreaFact[];
  factsMin: number;
  kindsMin: number;
  /** The schema's own answer: earns a page of its own (before the 10-town cap). */
  qualifies: boolean;
  main: boolean;
  /** Where it stands, in the approved Town pages wording (townPageRows). */
  status: 'main' | 'own' | 'short' | 'kind' | 'capped';
  label: string;
  /** "2 of 3 facts", and "2 of 2 kinds". */
  factsText: string;
  kindsText: string;
}

/** A town's progress towards a page of its own, by the schema's gate. */
export function townProgress(content: unknown, raw: string): TownProgress | null {
  const town = canonicalTown(content, raw);
  if (!town) return null;
  const f = areaPageFacts(content, town);
  const row = townPageRows(content).find((r) => r.town === town);
  return {
    town,
    facts: f.count,
    jobs: f.jobs,
    reviews: f.reviews,
    notes: f.notes,
    have: f.have,
    factsMin: AREA_FACTS_MIN,
    kindsMin: AREA_KINDS_MIN,
    qualifies: qualifiesForAreaPage(content, town),
    main: isMainCity(content, town),
    status: row?.status ?? 'short',
    label: row?.label ?? '',
    factsText: TOWN_FACTS_TEXT.facts(f.count),
    kindsText: TOWN_FACTS_TEXT.kinds(f.have.length),
  };
}

/** One photo or review the drawer lists: where it is in its list, and the town it is tagged to. */
export interface TownFactItem<T> {
  index: number;
  item: T;
  /** Tagged to this town. */
  here: boolean;
  /** The client's spelling of the town it is tagged to, or ''. */
  tagged: string;
}

const tagOf = (content: unknown, x: unknown) => canonicalTown(content, str(obj(x).town));

/**
 * The job photos a town could count: every project with an image, the ones tagged here first.
 * A project without an image never counts (the schema's `hasImage`), so it is not listed.
 */
export function townPhotos(content: unknown, town: string): TownFactItem<Project>[] {
  const projects = arr<Project>(obj(obj(content).work).projects);
  const out = projects
    .map((item, index) => ({ index, item, tagged: tagOf(content, item), here: false }))
    .filter(({ item }) => str(obj(obj(item).image).url) !== '');
  for (const x of out) x.here = x.tagged !== '' && x.tagged === canonicalTown(content, town);
  return [...out.filter((x) => x.here), ...out.filter((x) => !x.here)];
}

/** The reviews a town could count: every review with words, the ones tagged here first. */
export function townReviews(content: unknown, town: string): TownFactItem<Review>[] {
  const items = arr<Review>(obj(obj(content).testimonials).items);
  const out = items
    .map((item, index) => ({ index, item, tagged: tagOf(content, item), here: false }))
    .filter(({ item }) => str(obj(item).q) !== '');
  for (const x of out) x.here = x.tagged !== '' && x.tagged === canonicalTown(content, town);
  return [...out.filter((x) => x.here), ...out.filter((x) => !x.here)];
}

/** The town's sourced notes, with their place in extensions.townNotes (for removing one). */
export function townNotesFor(content: unknown, town: string): { index: number; note: TownNote }[] {
  const t = canonicalTown(content, town);
  return arr<TownNote>(obj(obj(content).extensions).townNotes)
    .map((note, index) => ({ index, note }))
    .filter(({ note }) => t !== '' && canonicalTown(content, note.town) === t);
}

/**
 * Tag a photo to the town, or untag it. A photo has one town, so tagging one tagged elsewhere
 * moves it. Returns the whole `work.projects` list, or null when nothing would change.
 */
export function tagPhoto(content: unknown, index: number, town: string, on: boolean): Project[] | null {
  const projects = arr<Project>(obj(obj(content).work).projects);
  const p = projects[index];
  const t = canonicalTown(content, town);
  if (!p || !t || !str(obj(p.image).url)) return null;
  if ((tagOf(content, p) === t) === on) return null;
  // withPhotoTown is the Services step's own rule: the client's spelling, and `loc` follows it.
  return projects.map((x, k) => (k === index ? (withPhotoTown(content, x as never, on ? t : '') as Project) : x));
}

/**
 * Tag a review to the town, or untag it. Saved as exactly `town`, as the Reviews step saves it.
 * Returns the whole `testimonials.items` list, or null when nothing would change.
 */
export function tagReview(content: unknown, index: number, town: string, on: boolean): Review[] | null {
  const items = arr<Review>(obj(obj(content).testimonials).items);
  const r = items[index];
  const t = canonicalTown(content, town);
  if (!r || !t || !str(r.q)) return null;
  if ((tagOf(content, r) === t) === on) return null;
  return items.map((x, k) => {
    if (k !== index) return x;
    if (on) return { ...x, town: t };
    const { town: _drop, ...rest } = x;
    return rest as Review;
  });
}

/**
 * Add a new review from this town. It is a real customer's words, so it needs everything the
 * Reviews step needs (draftMissing: text, name, source, the link for a public review, the
 * word-for-word tick). Returns the whole `testimonials.items` list, or null while incomplete.
 */
export function addTownReview(content: unknown, draft: ReviewDraft, town: string): Review[] | null {
  const t = canonicalTown(content, town);
  if (!t) return null;
  const items = arr<Review>(obj(obj(content).testimonials).items);
  const applied = applyDraft(items as never, { ...draft, town: t, index: null });
  return applied ? (applied.items as Review[]) : null;
}

/** Add a sourced note for this town. The whole `extensions.townNotes` list, or null. */
export function addNoteForTown(content: unknown, town: string, text: string, sourceUrl: string): TownNote[] | null {
  const notes = arr<TownNote>(obj(obj(content).extensions).townNotes);
  return addTownNote(content, notes, { town, text, sourceUrl });
}

/** Remove a note. The whole list, or null when the list is left empty (the step stores null). */
export function removeNote(content: unknown, index: number): TownNote[] | null {
  const notes = arr<TownNote>(obj(obj(content).extensions).townNotes);
  const next = notes.filter((_, k) => k !== index);
  return next.length ? next : null;
}

/** NEW UI strings (2026-11-18). Internal labels, console only: neutral statements, never a question. */
export const TOWN_FACTS_TEXT = {
  title: 'Town facts',
  close: 'Close',
  facts: (n: number) => `${n} of ${AREA_FACTS_MIN} facts`,
  kinds: (n: number) => `${n} of ${AREA_KINDS_MIN} kinds`,
  rule: `A town page needs ${AREA_FACTS_MIN} facts of at least ${AREA_KINDS_MIN} kinds, all tagged to the town.`,
  steps: { job: 'Job photos', review: 'Reviews', note: 'Town notes' } as Record<AreaFact, string>,
  jobHelp: 'A job photo counts once it is tagged to this town. A photo has one town.',
  noPhotos: 'No job photos yet. Photos are added on the Services step.',
  reviewHelp: 'A review counts once it is tagged to this town. A review has one town.',
  noReviews: 'No reviews yet.',
  newReview: 'New review from this town',
  addReview: 'Add review',
  noteHelp: 'A note counts with its source link. Facts about the town only, never generated.',
  tagHere: (town: string) => `In ${town}`,
  taggedElsewhere: (town: string) => `Tagged to ${town}`,
  back: 'Back',
  next: 'Next',
  done: 'Done',
} as const;
