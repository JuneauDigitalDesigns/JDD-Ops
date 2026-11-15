import { redirect } from 'next/navigation';

/**
 * The briefing moved onto the home page as a strip (Needs attention + Money) on 2026-11-15, and its
 * own page and card went away. This keeps old links and bookmarks landing on it.
 */
export default function BriefingPage() {
  redirect('/');
}
