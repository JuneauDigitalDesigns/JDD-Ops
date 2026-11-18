/**
 * A page as the export writes it, as React nodes (2026-11-18): nav, the page's sections, footer.
 * Shared by the Studio (PageStudio) and the lead's site preview (components/leads/preview), so both
 * draw a page the way the client's site will, from the template's own catalog components.
 *
 * Each section is wrapped exactly when lib/export.ts wirePages wraps it (its `emit`): a saved palette
 * override (sectionVars), a rhythm, or the scroll reveal. Anything else is the catalog component
 * itself with no element around it. That matters for the nav: every vertical nav is
 * `sticky top-0`, and a wrapper around it would pin it to the wrapper instead of the page. Until
 * this, the Studio wrapped every section and the lead preview wrapped every node, so in both the
 * nav scrolled away, unlike the live site, and the preview had no scroll reveal.
 *
 * Reveal: never the nav or footer; a body section by revealsOnScroll(ref, its index on the page),
 * the export's own rule.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { SiteContent } from '@/data/site';
import { rhythmClass, styleKeyFor, type PageInstance, type SectionRef, type SiteComposition } from '@/lib/pages';
import { REVEAL_CLASS, revealsOnScroll } from '@/lib/revealPolicy';
import { sectionVars } from '@/lib/palette';
import type { CategoryEntry } from './categories';
import { renderSection } from './compose-page';

export interface PageNode {
  key: string;
  node: ReactNode;
}

/** The wrapper the export writes around one section, or null when it writes none. */
export function sectionWrapper(
  ref: Pick<SectionRef, 'categoryId' | 'name' | 'rhythm'> & { id?: string },
  content: Pick<SiteContent, 'brand' | 'sectionStyles'>,
  reveal: boolean,
): { className?: string; style?: CSSProperties } | null {
  const style = sectionVars(content.brand, content.sectionStyles?.[styleKeyFor(ref)]);
  const className = [rhythmClass(ref.rhythm), reveal ? REVEAL_CLASS : ''].filter(Boolean).join(' ');
  const styled = Object.keys(style).length > 0;
  if (!styled && !className) return null;
  return { ...(className ? { className } : {}), ...(styled ? { style } : {}) };
}

/** The page's nodes in order: nav, each section, footer, each wrapped only as the export wraps it. */
export function pageNodes(
  page: PageInstance,
  chrome: SiteComposition['chrome'],
  categories: CategoryEntry[],
  content: SiteContent,
): PageNode[] {
  const items: { ref: SectionRef; reveal: boolean }[] = [
    { ref: chrome.nav, reveal: false },
    ...page.sections.map((ref, i) => ({ ref, reveal: revealsOnScroll(ref, i) })),
    { ref: chrome.footer, reveal: false },
  ];
  return items.map(({ ref, reveal }, i) => {
    const node = renderSection(ref, page, categories, content);
    const wrap = sectionWrapper(ref, content, reveal);
    return {
      key: `${page.route}-${ref.categoryId}-${i}`,
      node: wrap ? <div className={wrap.className} style={wrap.style}>{node}</div> : node,
    };
  });
}
