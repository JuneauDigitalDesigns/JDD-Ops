'use client';
// The lead card's Google rating and review count, drawn like Google's: ★★★★☆ 4.7 · 128 reviews
// (Xander, 2026-11-16).
//
// - Stars: a radio group. Click a star for a whole rating, hover to preview, arrows / Home / End
//   from the keyboard. Decimals show as a partly filled star.
// - The number beside them is a box for a precise rating (4.7): it saves on blur or Enter.
// - The count is a whole-number box with up and down arrows that step it and save.
// The save rules are lib/googleRatingInput.ts: a blank never saves, an invalid value is refused.
// - A copy button after the rating and after "reviews" (2026-11-18) copies the saved number alone
//   ("4.8", "127"): lib/leadCopy.ts. The boxes stay where you edit.
// No placeholder numbers: an empty box must never look like a rating the business has.

import { useEffect, useRef, useState } from 'react';
import { CaretDown, CaretUp, Star } from '@phosphor-icons/react';
import { formatRating } from '@/lib/cold-call-script';
import { RATING_UI, commitRating, commitReviewCount, starFill, stepReviewCount, stepStars } from '@/lib/googleRatingInput';
import { COPY_UI, ratingCopy, reviewCountCopy } from '@/lib/leadCopy';
import CopyButton from './CopyButton';

const STAR_GOLD = '#f4b400';
const BOX = 'h-7 rounded-[7px] border bg-transparent px-1.5 text-xs tabular-nums outline-none focus:border-[var(--accent)]';

function StarIcon({ fill, size = 18 }: { fill: number; size?: number }) {
  return (
    <span className="relative inline-block" style={{ width: size, height: size }} aria-hidden="true">
      <Star size={size} weight="regular" style={{ color: 'var(--rule-strong)', position: 'absolute', inset: 0 }} />
      {fill > 0 && (
        <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.round(fill * 100)}%` }} data-fill={fill}>
          <Star size={size} weight="fill" style={{ color: STAR_GOLD }} />
        </span>
      )}
    </span>
  );
}

export interface GoogleRatingFieldProps {
  rating: number | undefined;
  count: number | undefined;
  /** Called only with a valid value that differs from the stored one. */
  onRating: (r: number) => void;
  onCount: (n: number) => void;
}

export default function GoogleRatingField({ rating, count, onRating, onCount }: GoogleRatingFieldProps) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? rating ?? null;

  const [ratingDraft, setRatingDraft] = useState(formatRating(rating) ?? '');
  const [ratingBad, setRatingBad] = useState(false);
  useEffect(() => { setRatingDraft(formatRating(rating) ?? ''); setRatingBad(false); }, [rating]);

  const [countDraft, setCountDraft] = useState(count === undefined ? '' : String(count));
  const [countBad, setCountBad] = useState(false);
  useEffect(() => { setCountDraft(count === undefined ? '' : String(count)); setCountBad(false); }, [count]);

  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const setStars = (n: number) => {
    if (n !== rating) onRating(n);
  };
  const leaveRating = () => {
    const c = commitRating(ratingDraft, rating);
    if (c.kind === 'refuse') { setRatingBad(true); return; }
    setRatingBad(false);
    if (c.kind === 'save') onRating(c.value);
    else setRatingDraft(formatRating(rating) ?? '');
  };
  const leaveCount = (draft = countDraft) => {
    const c = commitReviewCount(draft, count);
    if (c.kind === 'refuse') { setCountBad(true); return; }
    setCountBad(false);
    if (c.kind === 'save') onCount(c.value);
    else setCountDraft(count === undefined ? '' : String(count));
  };
  const step = (delta: 1 | -1) => {
    const typed = commitReviewCount(countDraft, count);
    const from = typed.kind === 'save' ? typed.value : count;
    const next = stepReviewCount(from, delta);
    setCountDraft(String(next));
    leaveCount(String(next));
  };

  // Roving tab stop: the checked star, or the first when there's no rating.
  const tabStar = rating ? Math.min(5, Math.max(1, Math.round(rating))) : 1;

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
      <div
        role="radiogroup"
        aria-label={RATING_UI.group}
        className="flex items-center"
        onMouseLeave={() => setHover(null)}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            ref={(el) => { starRefs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={rating !== undefined && Math.round(rating) === i}
            aria-label={RATING_UI.setStars(i)}
            title={RATING_UI.setStars(i)}
            tabIndex={i === tabStar ? 0 : -1}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(null)}
            onClick={() => setStars(i)}
            onKeyDown={(e) => {
              const next = stepStars(rating, e.key);
              if (next === null) return;
              e.preventDefault();
              setStars(next);
              starRefs.current[next]?.focus();
            }}
            className="rounded-[4px] p-px outline-none focus-visible:shadow-[0_0_0_2px_var(--accent-glow)]"
          >
            <StarIcon fill={starFill(shown, i)} />
          </button>
        ))}
      </div>

      <input
        value={ratingDraft}
        inputMode="decimal"
        aria-label={RATING_UI.ratingInput}
        aria-invalid={ratingBad || undefined}
        title={ratingBad ? RATING_UI.badRating : undefined}
        onChange={(e) => { setRatingDraft(e.target.value); setRatingBad(false); }}
        onBlur={leaveRating}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); leaveRating(); }
          // preventDefault is what the card checks; see LeadModal's Esc listener.
          if (e.key === 'Escape') { e.preventDefault(); setRatingDraft(formatRating(rating) ?? ''); setRatingBad(false); }
        }}
        className={`${BOX} w-[42px] font-semibold`}
        style={{ borderColor: ratingBad ? 'var(--danger)' : 'var(--rule)' }}
      />
      {ratingCopy(rating) && <CopyButton text={ratingCopy(rating)!} label={COPY_UI.rating} />}

      <span className="text-fg3" aria-hidden="true">·</span>

      <span className="inline-flex items-center">
        <input
          value={countDraft}
          inputMode="numeric"
          aria-label={RATING_UI.countInput}
          aria-invalid={countBad || undefined}
          title={countBad ? RATING_UI.badCount : undefined}
          onChange={(e) => { setCountDraft(e.target.value); setCountBad(false); }}
          onBlur={() => leaveCount()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); leaveCount(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); step(1); }
            if (e.key === 'ArrowDown') { e.preventDefault(); step(-1); }
            if (e.key === 'Escape') { e.preventDefault(); setCountDraft(count === undefined ? '' : String(count)); setCountBad(false); }
          }}
          className={`${BOX} w-[60px] rounded-r-none`}
          style={{ borderColor: countBad ? 'var(--danger)' : 'var(--rule)' }}
        />
        <span className="flex h-7 flex-col overflow-hidden rounded-r-[7px] border border-l-0" style={{ borderColor: 'var(--rule)' }}>
          <button type="button" aria-label={RATING_UI.more} title={RATING_UI.more} onClick={() => step(1)} className="flex flex-1 items-center px-1 text-fg3 hover:text-fg">
            <CaretUp size={9} weight="bold" />
          </button>
          <button type="button" aria-label={RATING_UI.fewer} title={RATING_UI.fewer} onClick={() => step(-1)} className="flex flex-1 items-center border-t px-1 text-fg3 hover:text-fg" style={{ borderColor: 'var(--rule)' }}>
            <CaretDown size={9} weight="bold" />
          </button>
        </span>
      </span>
      <span className="text-fg2">{RATING_UI.reviews(count ?? null)}</span>
      {reviewCountCopy(count) && <CopyButton text={reviewCountCopy(count)!} label={COPY_UI.reviews} />}
    </div>
  );
}
