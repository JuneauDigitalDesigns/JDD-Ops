// Links inside a preview frame go nowhere (Xander, 2026-11-19: "The studio preview should only
// ever show the preview of the client site, and it should never be used to navigate to other
// parts of the console app.").
//
// PreviewFrame renders the client's site into an about:blank iframe whose <base> is the console's
// own origin, so the site's fonts and images load. The same <base> resolves every link in the site
// against the console: a nav link to /services, a footer link to /privacy and a CTA to #cta all
// opened console pages inside the frame (#cta is the console's home page there), and a
// target="_blank" link opened one in a new tab.
//
// So the frame's document cancels the default of every link click, middle click and form submit,
// in the capture phase, before anything inside sees it. It only cancels the default: it never
// stops the event, so the Studio's own handlers run as before (hover to edit, the icon picker),
// and so do the site's (a nav's menu button still opens its menu). A next/link would also stand
// down, since it checks defaultPrevented before routing.

/** The events whose default can leave the preview. */
export const LEAVING_EVENTS = ['click', 'auxclick', 'submit'] as const;

type Closest = { closest?: (selector: string) => unknown; parentElement?: unknown; nodeType?: number };

/** Whether this event's default would take the frame, or the console, somewhere. */
export function leavesPreview(e: { type: string; target: unknown }): boolean {
  if (e.type === 'submit') return true;
  let t = e.target as Closest | null;
  // A text node has no closest(): start from its element.
  if (t && t.nodeType === 3) t = (t.parentElement as Closest | null) ?? null;
  // Duck-typed, not instanceof: the target belongs to the iframe's realm, not the console's.
  return typeof t?.closest === 'function' && t.closest('a[href], area[href]') != null;
}

type Listenable = {
  addEventListener: (type: string, fn: (e: Event) => void, capture: boolean) => void;
  removeEventListener: (type: string, fn: (e: Event) => void, capture: boolean) => void;
};

/** Makes every link and form in `doc` inert. Returns the undo. */
export function makeLinksInert(doc: Listenable): () => void {
  const cancel = (e: Event) => {
    if (leavesPreview(e)) e.preventDefault();
  };
  for (const type of LEAVING_EVENTS) doc.addEventListener(type, cancel, true);
  return () => {
    for (const type of LEAVING_EVENTS) doc.removeEventListener(type, cancel, true);
  };
}
