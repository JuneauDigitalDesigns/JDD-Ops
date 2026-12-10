'use client';
// The two review links every review section draws (wording R1 to R3 in lib/reviewLinks.ts, approved
// word for word):
//
//   <ReviewCardLink review={t} />        a card's cue, "Read on Google", whose link covers the whole
//                                        card (a stretched link: the card stays a <figure>, the one
//                                        real <a> is the cue, its ::after fills the card). The card
//                                        needs `relative`, which `linkedCard(t)` gives only to a card
//                                        with a link, so a card without one renders exactly as before.
//   <ProfileReviewsLink extensions />    "See all reviews on Google", under the rating where the
//                                        section has one, else under its heading.
//
// Each draws nothing without a real link. In the Studio's live preview (useEditing) neither is a
// link: the cue and the words show as plain text with no overlay, so clicking a card's words edits
// them instead of opening the review. Client repos' passthrough useEditing is always false.
// Colour, size and spacing come from the section (`className`); the only mark is the icon set's
// external-link arrow. No drawn graphics.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/review-links.test.mjs).
import { ArrowUpRight } from '@phosphor-icons/react';
import { useEditing } from '@/lib/editable';
import { profileLinkText, profileReviewsLink, reviewCue, reviewLinkFor, reviewLinkLabel } from '@/lib/reviewLinks';

/** `relative` for a card whose review has a link (the stretched link fills it), else ''. */
export function linkedCard(review: unknown): string {
  return reviewLinkFor(review) ? 'relative' : '';
}

const ROW = 'inline-flex items-center gap-1 font-semibold';

/** A review card's cue and whole-card link; nothing when the review has no link. */
export function ReviewCardLink({ review, className = '' }: { review: unknown; className?: string }) {
  const editing = useEditing();
  const href = reviewLinkFor(review);
  if (!href) return null;
  const inner = (
    <>
      {reviewCue(review)}
      <ArrowUpRight size={14} weight="bold" className="shrink-0" aria-hidden="true" />
    </>
  );
  if (editing) return <span className={`${ROW} self-start ${className}`}>{inner}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener nofollow"
      aria-label={reviewLinkLabel(review)}
      className={`${ROW} self-start underline-offset-2 after:absolute after:inset-0 after:z-[1] after:content-[''] hover:underline focus-visible:underline ${className}`}
    >
      {inner}
    </a>
  );
}

/**
 * "See all reviews on Google" (or "See all reviews"); nothing when the business has no such link.
 * `wrap` puts it in a block of that class, for a spot where it would otherwise sit beside an inline
 * neighbour (a rating pill); the block is drawn only with the link. `button` drops the underline: the
 * section draws it as a button (Xander, 2026-12-09: a button to see more reviews on Google, shown
 * only when there is a real link), same words.
 */
export function ProfileReviewsLink({ extensions, className = '', wrap, button = false }: { extensions: unknown; className?: string; wrap?: string; button?: boolean }) {
  const editing = useEditing();
  const href = profileReviewsLink(extensions);
  if (!href) return null;
  const inner = (
    <>
      {profileLinkText(href)}
      <ArrowUpRight size={14} weight="bold" className="shrink-0" aria-hidden="true" />
    </>
  );
  const link = editing ? (
    <span className={`${ROW} ${className}`}>{inner}</span>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noopener nofollow"
      className={`${ROW} ${button ? 'transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]' : 'underline underline-offset-2'} ${className}`}
    >
      {inner}
    </a>
  );
  return wrap === undefined ? link : <div className={wrap}>{link}</div>;
}
