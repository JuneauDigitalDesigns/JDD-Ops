'use client';

/**
 * The town facts drawer (2026-11-18): opened by clicking a town under "Town pages", it slides over
 * the Town notes card with one step per kind of fact a town page counts (lib/townFacts.ts has the
 * rules, which are @jdd/schema's gate). Every change goes through the wizard's `setField`, the same
 * edit layer and paths as the Services, Reviews and Area steps.
 *
 * `TownFactsView` holds no state of its own, so a test can render it and press its buttons; the
 * default export keeps the step and the half-typed review and note.
 */
import { useEffect, useState } from 'react';
import { REVIEW_SOURCES, type AreaFact, type ReviewSource } from '@jdd/schema';
import { ArrowSquareOut, Star, Trash, X } from '@phosphor-icons/react';
import type { SiteContent } from '@/data/site';
import type { SetField } from '@/components/fields';
import { EMPTY_DRAFT, draftMissing, type ReviewDraft } from '@/lib/review-draft';
import { isSourceUrl } from '@/lib/intake-towns';
import { previewSrc } from '@/lib/stagedUploads';
import {
  TOWN_FACT_KINDS, TOWN_FACTS_TEXT as T,
  townProgress, townPhotos, townReviews, townNotesFor,
  tagPhoto, tagReview, addTownReview, addNoteForTown, removeNote,
} from '@/lib/townFacts';
import { Tag, INPUT, FIELD_LABEL } from './ui';

// The Reviews step's own labels (ReviewsStep.tsx), so a review reads the same wherever it is typed.
const SOURCE_LABEL: Record<ReviewSource, string> = {
  google: 'Google review', yelp: 'Yelp review', facebook: 'Facebook review', client: 'From the client', other: 'Other',
};
const NEEDS_LINK = new Set<string>(['google', 'yelp', 'facebook']);

export type NoteDraft = { text: string; sourceUrl: string };

export default function TownFactsDrawer({
  content, town, setField, onClose,
}: {
  content: SiteContent;
  town: string;
  setField: SetField;
  onClose: () => void;
}) {
  const [step, setStep] = useState<AreaFact>('job');
  const [review, setReview] = useState<ReviewDraft>({ ...EMPTY_DRAFT, town });
  const [note, setNote] = useState<NoteDraft>({ text: '', sourceUrl: '' });
  useEffect(() => {
    // Escape closes, except while typing: a half-typed review or note lives only in this drawer.
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      if (e.key === 'Escape' && !typing) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <TownFactsView
      content={content} town={town} setField={setField} onClose={onClose}
      step={step} onStep={setStep}
      review={review} onReview={setReview}
      note={note} onNote={setNote}
    />
  );
}

export function TownFactsView({
  content, town, setField, onClose, step, onStep, review, onReview, note, onNote,
}: {
  content: SiteContent;
  town: string;
  setField: SetField;
  onClose: () => void;
  step: AreaFact;
  onStep: (s: AreaFact) => void;
  review: ReviewDraft;
  onReview: (d: ReviewDraft) => void;
  note: NoteDraft;
  onNote: (n: NoteDraft) => void;
}) {
  const p = townProgress(content, town);
  if (!p) return null;
  const at = TOWN_FACT_KINDS.indexOf(step);
  const count: Record<AreaFact, number> = { job: p.jobs, review: p.reviews, note: p.notes };
  const photos = townPhotos(content, p.town);
  const reviews = townReviews(content, p.town);
  const notes = townNotesFor(content, p.town);
  const nextReviews = addTownReview(content, review, p.town);
  const reviewMissing = draftMissing(review);
  const linkNeeded = review.source !== '' && NEEDS_LINK.has(review.source);
  const nextNotes = addNoteForTown(content, p.town, note.text, note.sourceUrl);
  const filled = Math.min(p.facts, p.factsMin);

  return (
    <aside
      data-town-facts={p.town}
      aria-label={`${T.title}: ${p.town}`}
      className="absolute inset-0 z-20 flex flex-col overflow-hidden rounded-xl border border-uiCardRule bg-uiBg shadow-[0_18px_40px_-18px_rgba(20,30,40,.45)]"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-uiCardRule/70 px-3.5 py-2.5">
        <h3 className="font-chromeMono text-2xs uppercase tracking-[0.14em] text-uiFg2">{T.title}</h3>
        <span className="inline-flex h-6 items-center rounded-full border border-[rgba(31,111,120,.45)] bg-[rgba(31,111,120,.12)] px-2.5 text-[12.5px] font-semibold text-[#174f56]">{p.town}</span>
        <button type="button" aria-label={T.close} data-town-facts-close onClick={onClose} className="ml-auto rounded p-1 text-uiFg3 hover:text-uiInk">
          <X size={14} weight="bold" />
        </button>
      </header>

      <div className="shrink-0 space-y-1.5 border-b border-uiCardRule/50 px-4 py-3" data-town-progress>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-chromeMono text-[13px] font-semibold text-uiInk" data-town-progress-facts>{p.factsText}</span>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: p.factsMin }, (_, k) => (
              <span key={k} className="h-1.5 w-6 rounded-full" style={{ background: k < filled ? (p.qualifies ? 'var(--ok)' : 'var(--warn)') : 'var(--ui-rule-strong)' }} />
            ))}
          </span>
          <span className="font-chromeMono text-[12px] text-uiFg2" data-town-progress-kinds>{p.kindsText}</span>
          {/* The Town pages row's own words, when they add to the count: a second kind needed, an
              own page, or over the 10-town limit. Short of facts, the count above already says it. */}
          {p.status !== 'short' && (
            <span className={`ml-auto font-chromeMono text-[11px] ${p.status === 'own' ? 'text-ok' : 'text-[#7d500f]'}`} data-town-status={p.status}>{p.label}</span>
          )}
        </div>
        <p className="text-2xs leading-relaxed text-uiFg3">{T.rule}</p>
      </div>

      <nav className="flex shrink-0 gap-1 border-b border-uiCardRule/50 px-3 py-2" aria-label={T.title}>
        {TOWN_FACT_KINDS.map((k, i) => (
          <button
            key={k}
            type="button"
            data-town-step={k}
            aria-current={k === step ? 'step' : undefined}
            onClick={() => onStep(k)}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] ${k === step ? 'bg-[rgba(31,111,120,.12)] font-semibold text-[#174f56]' : 'text-uiFg3 hover:text-uiInk'}`}
          >
            <span className="font-chromeMono text-[10.5px]">{i + 1}</span>
            {T.steps[k]}
            <span className={`font-chromeMono text-[10.5px] ${count[k] ? 'text-ok' : 'text-uiFg3'}`}>{count[k]}</span>
          </button>
        ))}
      </nav>

      <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {step === 'job' && (
          <>
            <p className="text-2xs leading-relaxed text-uiFg3">{T.jobHelp}</p>
            {photos.length === 0 && <p className="text-[13px] text-uiFg2">{T.noPhotos}</p>}
            <ul className="space-y-1.5">
              {photos.map(({ index, item, here, tagged }) => {
                const src = previewSrc(item.image?.url ?? '');
                return (
                  <li key={index} className="flex items-center gap-2.5" data-town-photo={index}>
                    <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-uiSurface font-chromeMono text-[9px] text-uiFg3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : 'staged'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-uiInk">{item.caption || item.t}</span>
                      {tagged && !here && <span className="block font-chromeMono text-[10.5px] text-uiFg3">{T.taggedElsewhere(tagged)}</span>}
                    </span>
                    <TagToggle
                      on={here}
                      label={T.tagHere(p.town)}
                      onClick={() => { const next = tagPhoto(content, index, p.town, !here); if (next) setField('work.projects', next); }}
                    />
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {step === 'review' && (
          <>
            <p className="text-2xs leading-relaxed text-uiFg3">{T.reviewHelp}</p>
            {reviews.length === 0 && <p className="text-[13px] text-uiFg2">{T.noReviews}</p>}
            <ul className="space-y-1.5">
              {reviews.map(({ index, item, here, tagged }) => (
                <li key={index} className="flex items-center gap-2.5" data-town-review={index}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-uiInk">“{item.q}”</span>
                    <span className="block font-chromeMono text-[10.5px] text-uiFg3">
                      {item.a}{tagged && !here ? ` · ${T.taggedElsewhere(tagged)}` : ''}
                    </span>
                  </span>
                  <TagToggle
                    on={here}
                    label={T.tagHere(p.town)}
                    onClick={() => { const next = tagReview(content, index, p.town, !here); if (next) setField('testimonials.items', next); }}
                  />
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 rounded-[10px] border border-uiCardRule/70 bg-panel p-3" data-town-new-review>
              <p className={FIELD_LABEL}>{T.newReview}</p>
              <div className="flex flex-wrap items-end gap-2.5">
                <label>
                  <span className={FIELD_LABEL}>Source</span>
                  <select value={review.source} onChange={(e) => onReview({ ...review, source: e.target.value as ReviewSource })} className={`${INPUT} w-40`}>
                    {REVIEW_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABEL[s]}</option>)}
                  </select>
                </label>
                <label className="min-w-[160px] flex-1">
                  <span className={FIELD_LABEL}>Review link {linkNeeded ? '' : <Tag>Optional</Tag>}</span>
                  <input value={review.sourceUrl} onChange={(e) => onReview({ ...review, sourceUrl: e.target.value })} className={INPUT} />
                </label>
              </div>
              <div className="flex flex-wrap items-end gap-2.5">
                <label className="min-w-[160px] flex-1">
                  <span className={FIELD_LABEL}>Name as shown</span>
                  <input value={review.a} onChange={(e) => onReview({ ...review, a: e.target.value })} className={INPUT} />
                </label>
                <fieldset>
                  <legend className={FIELD_LABEL}>Stars</legend>
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" aria-label={`${n} star${n === 1 ? '' : 's'}`} aria-pressed={review.stars === n} onClick={() => onReview({ ...review, stars: review.stars === n ? 0 : n })} className="p-0.5">
                        <Star size={17} weight="fill" style={{ color: n <= review.stars ? 'var(--warn)' : 'var(--ui-rule-strong)' }} />
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
              <label className="block">
                <span className={FIELD_LABEL}>Review text</span>
                <textarea
                  value={review.q}
                  onChange={(e) => onReview({ ...review, q: e.target.value })}
                  rows={3}
                  className={`${INPUT} h-auto resize-none py-2 leading-relaxed`}
                />
              </label>
              <label className="flex items-start gap-2.5 rounded-lg border px-3 py-2 text-[13px]" style={{ borderColor: 'rgba(31,111,120,.45)', background: 'rgba(31,111,120,.06)' }}>
                <input type="checkbox" checked={review.verbatim} onChange={(e) => onReview({ ...review, verbatim: e.target.checked })} className="mt-0.5 h-4 w-4" style={{ accentColor: 'var(--accent)' }} />
                <span>Copied word for word from the review. Not edited, not combined.</span>
              </label>
              <div className="flex items-center gap-3">
                <p className="min-w-0 flex-1 text-xs leading-snug text-uiFg3" role="status">
                  {reviewMissing.length > 0 && <>To save, it needs: {reviewMissing.join(', ')}.</>}
                </p>
                <button
                  type="button"
                  data-town-add-review
                  disabled={!nextReviews}
                  onClick={() => { if (nextReviews) { setField('testimonials.items', nextReviews); onReview({ ...EMPTY_DRAFT, source: review.source, town: p.town }); } }}
                  className="btn btn-sm btn-primary shrink-0 disabled:opacity-50"
                >
                  {T.addReview}
                </button>
              </div>
            </div>
          </>
        )}

        {step === 'note' && (
          <>
            <p className="text-2xs leading-relaxed text-uiFg3">{T.noteHelp}</p>
            {notes.map(({ index, note: n }) => (
              <div key={index} className="flex flex-col gap-1.5 rounded-[10px] border border-uiCardRule/70 bg-panel px-3 py-2.5" data-town-note={index}>
                <div className="flex items-start gap-2">
                  <p className="min-w-0 flex-1 text-[13.5px] leading-snug text-uiInk">{n.text}</p>
                  <button
                    type="button"
                    aria-label="Remove note"
                    onClick={() => setField('extensions.townNotes', removeNote(content, index))}
                    className="rounded p-1 text-uiFg3 hover:text-uiInk"
                  >
                    <Trash size={13} />
                  </button>
                </div>
                <a href={n.sourceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 truncate font-chromeMono text-[11.5px] text-uiAccent">
                  <ArrowSquareOut size={12} className="shrink-0" /> {n.sourceUrl.replace(/^https?:\/\//, '')}
                </a>
              </div>
            ))}
            <div className="flex flex-col gap-2.5 border-t border-uiCardRule/60 pt-3" data-town-new-note>
              <label className="block">
                <span className={FIELD_LABEL}>Note</span>
                <textarea
                  value={note.text}
                  onChange={(e) => onNote({ ...note, text: e.target.value })}
                  rows={2}
                  className="w-full rounded-lg border border-ruleStrong bg-panel px-2.5 py-1.5 text-[13.5px] text-fg outline-none focus:border-accent"
                />
              </label>
              <label className="block">
                <span className={FIELD_LABEL}>Source link <Tag tone="warn">Required</Tag></span>
                <input
                  value={note.sourceUrl}
                  placeholder="https://"
                  onChange={(e) => onNote({ ...note, sourceUrl: e.target.value })}
                  aria-invalid={note.sourceUrl.trim() !== '' && !isSourceUrl(note.sourceUrl)}
                  className={`${INPUT} ${note.sourceUrl.trim() && !isSourceUrl(note.sourceUrl) ? 'border-danger' : ''}`}
                />
              </label>
              <div className="flex justify-end">
                <button
                  type="button"
                  data-town-add-note
                  disabled={!nextNotes}
                  onClick={() => { if (nextNotes) { setField('extensions.townNotes', nextNotes); onNote({ text: '', sourceUrl: '' }); } }}
                  className="btn btn-sm btn-primary disabled:opacity-40"
                >
                  Add note
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <footer className="flex shrink-0 items-center gap-2 border-t border-uiCardRule/70 px-4 py-2.5">
        <button type="button" data-town-back disabled={at === 0} onClick={() => onStep(TOWN_FACT_KINDS[at - 1])} className="btn btn-sm disabled:opacity-40">{T.back}</button>
        <span className="ml-auto" />
        {at < TOWN_FACT_KINDS.length - 1 ? (
          <button type="button" data-town-next onClick={() => onStep(TOWN_FACT_KINDS[at + 1])} className="btn btn-sm btn-primary">{T.next}</button>
        ) : (
          <button type="button" data-town-done onClick={onClose} className="btn btn-sm btn-primary">{T.done}</button>
        )}
      </footer>
    </aside>
  );
}

function TagToggle({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-[12.5px] transition-colors ${on
        ? 'border border-[rgba(31,111,120,.45)] bg-[rgba(31,111,120,.12)] font-semibold text-[#174f56]'
        : 'border border-dashed border-uiCardRule text-uiFg3 hover:text-uiInk'}`}
    >
      {label}
    </button>
  );
}
