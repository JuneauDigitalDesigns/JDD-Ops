'use client';
// The lead's site, filling the window over the console (mockup v3.3, Xander 2026-11-14). Since
// 2026-11-15 it is the site alone, edge to edge: no bar, no Mark what's real, no Computer / Phone,
// no "Sample site" line ("not really supposed to be a mock-up view, but rather just an example of
// the site"). A floating X at the top right, Esc and the browser's Back close it.
//
// Rendered in the browser from the trade's template by the Studio's own pieces: the template's
// composition (vertical-templates.tsx), the catalog (categories.tsx) and pageNodes (page-nodes.tsx,
// the page as the export writes it, wrappers and all, so the nav pins and sections reveal as on the
// live site), inside a PreviewFrame iframe as wide as the window, so the template's breakpoints
// answer to it. Nothing here copies or overrides a template component (test/preview-wiring.test.mjs);
// the preview's own parts are layers over the frame. The
// content is lib/lead-preview.ts's: the lead's real facts, photos and reviews, template
// placeholders everywhere else. Nothing here is saved, exported or carried over, except the Colors
// drawer's pick, which is saved on the lead and carries over on conversion (D4, 2026-11-15).
//
// It's a local, screen-shared demo: every link inside is caught and turned into a page change.
//   /                       home            /services, /about, /contact   those template pages
//   /services/<slug>        the one mock service page, with that service's name
//   /areas                  the template's "Areas we serve" index
//   /areas/<slug>           the one mock town page, with that town's name
// The nav's "Areas" item opens a menu of the lead's towns on a wide window; on a narrow one it opens
// the index. Both list the towns as the template's areasIndex does: the main city links home (L4)
// and has no mock page. Every link is a fresh page, as on the live site, so an open phone menu
// closes even on a link to the page it is on. tel:, mailto:, outside links and forms do nothing.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@phosphor-icons/react';
import PreviewFrame from '@/app/c/[slug]/build/PreviewFrame';
import { buildCategories } from '@/app/c/[slug]/build/categories';
import { pageNodes } from '@/app/c/[slug]/build/page-nodes';
import { verticalServicePage, verticalTemplateFor } from '@/app/c/[slug]/build/vertical-templates';
import type { PageInstance, SiteComposition } from '@/lib/pages';
import { buildLeadPreview } from '@/lib/lead-preview';
import { areasIndex } from '@/lib/townLinks';
import { CLOSE_INSET, closeButtonTop } from '@/lib/previewClose';
import { creditIconSpot, stockPhotoBase } from '@/lib/stockPhotos';
import PhotoCreditIcon from './PhotoCreditIcon';
import { PREVIEW } from '@/lib/lead-sales-ui-copy';
import type { QueuedLead } from '@/lib/leadTypes';
import ColorsDrawer from '@/components/colors/ColorsDrawer';
import { colorPresetById, matchColorPreset, presetsForTemplate, type ColorPreset } from '@/data/palette-presets';
import { COLORS } from '@/lib/color-presets-copy';

type Route =
  | { kind: 'home' | 'services' | 'about' | 'contact' | 'areas' }
  | { kind: 'service' | 'town'; slug: string }
  | { kind: 'spoke'; town: string; service: string };
/** Previews open now: the Back handling below counts them (see its effect). */
let openPreviews = 0;

/** Tailwind's lg: the template navs show their desktop links from here up. */
const LG = 1024;

/**
 * On a wide window the nav's Areas opens a menu here, so it carries the same down arrow as the
 * template's Services dropdown: Phosphor's bold CaretDown at 14px in the nav's soft ink (Xander,
 * 2026-11-15). Below lg the nav is the phone menu, where Areas opens the Areas page, so no arrow.
 */
const CARET = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M216.49 104.49l-80 80a12 12 0 0 1-17 0l-80-80a12 12 0 0 1 17-17L128 159l71.51-71.52a12 12 0 0 1 17 17Z'/%3E%3C/svg%3E";
// The link is laid out as one row that never wraps (2026-11-18): as a plain inline link the arrow
// could drop onto a line of its own under "Areas" and push the word up. Now it sits to the right,
// inline, about where the Services arrow sits on the client sites.
const AREAS_CARET_CSS = `
@media (min-width: ${LG}px) {
  nav a[href="/areas"] { display: inline-flex; flex-direction: row; align-items: center; white-space: nowrap; }
  nav a[href="/areas"]::after {
    content: ""; display: inline-block; flex: none; width: 14px; height: 14px; margin-left: 6px;
    background: var(--ink-soft, currentColor);
    -webkit-mask: url("${CARET}") center / contain no-repeat; mask: url("${CARET}") center / contain no-repeat;
  }
}`;

function routeOf(href: string): Route | null {
  let path: string;
  try {
    const u = new URL(href, 'http://preview.local');
    if (u.host !== 'preview.local' && u.host !== window.location.host) return null;
    path = u.pathname.replace(/\/+$/, '') || '/';
  } catch {
    return null;
  }
  if (path === '/') return { kind: 'home' };
  const parts = path.slice(1).split('/');
  if (parts[0] === 'services') return parts[1] ? { kind: 'service', slug: parts[1] } : { kind: 'services' };
  if (parts[0] === 'areas') {
    if (parts[1] && parts[2]) return { kind: 'spoke', town: parts[1], service: parts[2] };
    return parts[1] ? { kind: 'town', slug: parts[1] } : { kind: 'areas' };
  }
  if (parts[0] === 'about') return { kind: 'about' };
  if (parts[0] === 'contact') return { kind: 'contact' };
  return { kind: 'home' };
}

export default function LeadSitePreview({
  lead, onClose, onPickColorPreset,
}: {
  lead: QueuedLead;
  onClose: () => void;
  /** Save the Colors drawer's pick on the lead (D4, 2026-11-15). It carries over on conversion. */
  onPickColorPreset?: (id: string) => void;
}) {
  const model = useMemo(() => buildLeadPreview(lead), [lead]);
  const { vertical } = model;

  // The Colors drawer (data/palette-presets.ts). The lead's saved pick, when it is one of this trade's
  // presets, else the template default the preview is built in. A pick shows at once and is saved on
  // the lead through the sales tool's own patch, which puts the lead back if the save fails.
  const colorPresets = useMemo(() => presetsForTemplate(vertical), [vertical]);
  const savedPreset = useMemo(() => {
    const hit = colorPresetById(lead.colorPreset);
    return hit && hit.vertical === vertical ? hit.preset : null;
  }, [lead.colorPreset, vertical]);
  const [picked, setPicked] = useState<ColorPreset | null>(savedPreset);
  const [colorsOpen, setColorsOpen] = useState(false);
  const colorsOpenRef = useRef(colorsOpen);
  colorsOpenRef.current = colorsOpen;
  const content = useMemo(
    () => (picked ? { ...model.content, brand: { ...model.content.brand, palette: { ...model.content.brand.palette, ...picked.palette } } } : model.content),
    [model.content, picked],
  );
  const colorSelected = matchColorPreset(vertical, content.brand.palette)?.id ?? null;
  function pickColor(p: ColorPreset) {
    setPicked(p);
    if (p.id !== lead.colorPreset) onPickColorPreset?.(p.id);
  }
  const categories = useMemo(() => buildCategories(content), [content]);
  const vt = verticalTemplateFor(vertical);
  const comp = useMemo<SiteComposition | null>(() => vt?.build() ?? null, [vt]);

  const [route, setRoute] = useState<Route>({ kind: 'home' });
  // Bumped by every link: the page is drawn anew, as a live site reloads it (the phone menu closes).
  const [visit, setVisit] = useState(0);
  const [areasMenu, setAreasMenu] = useState<{ left: number; top: number } | null>(null);
  /** The Unsplash credit, open on hover, focus or a tap of its "i". */
  const [creditOpen, setCreditOpen] = useState(false);
  const siteRef = useRef<HTMLDivElement | null>(null);
  // The window of the frame the site is drawn in.
  const [siteWin, setSiteWin] = useState<Window | null>(null);
  const attachSite = useCallback((el: HTMLDivElement | null) => {
    siteRef.current = el;
    if (el) setSiteWin(el.ownerDocument.defaultView);
  }, []);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const page = useMemo<PageInstance | null>(() => {
    if (!comp || !vt) return null;
    const byType = (t: string) => comp.pages.find((p) => p.pageType === t) ?? null;
    switch (route.kind) {
      case 'home': return byType('home');
      case 'services': return byType('services');
      case 'about': return byType('about');
      case 'contact': return byType('contact');
      case 'service': {
        const s = model.services.find((x) => x.slug === route.slug);
        return s ? verticalServicePage(vertical, s.slug, s.name) : byType('home');
      }
      case 'town': {
        const t = model.towns.find((x) => x.slug === route.slug);
        if (!t || !vt.areaSections) return byType('home');
        return { route: `areas/${t.slug}`, pageType: 'area', label: t.town, templateId: `${vertical}:area`, navVisible: false, sections: vt.areaSections() };
      }
      case 'spoke': {
        // A service in a town: the template's real spoke page, as the export builds it
        // (vertical-templates syncAreaPages): route areas/<town>/<service>, pageType 'spoke'.
        const t = model.towns.find((x) => x.slug === route.town);
        const s = model.services.find((x) => x.slug === route.service);
        if (!t || !s || !vt.spokeSections) return byType('home');
        return { route: `areas/${t.slug}/${s.slug}`, pageType: 'spoke', label: `${s.name} in ${t.town}`, templateId: `${vertical}:spoke`, navVisible: false, sections: vt.spokeSections() };
      }
      case 'areas':
        if (!vt.areasIndexSections) return byType('home');
        return { route: 'areas', pageType: 'areas', label: PREVIEW.areas, templateId: `${vertical}:areas`, navVisible: true, sections: vt.areasIndexSections() };
    }
    return null;
  }, [comp, vt, route, model, vertical]);

  // The computer Areas menu: the Areas page's own list (main city home, each other town its page).
  const areasMenuTowns = useMemo(() => areasIndex(content), [content]);

  const nodes = useMemo(() => (page && comp ? pageNodes(page, comp.chrome, categories, content) : []), [page, comp, categories, content]);

  // Esc closes, before the sales tool or the lead card see it. The site runs in its own frame, and
  // after a click in it the focus is the frame's body, so the frame's window listens too: the
  // console window never sees that key, and neither does the site's wrapper (2026-11-14 click-through).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      // The Colors drawer closes first, then the Areas menu, then the photo credit, then the preview.
      if (colorsOpenRef.current) setColorsOpen(false);
      else if (areasMenu) setAreasMenu(null);
      else if (creditOpen) setCreditOpen(false);
      else closeRef.current();
    };
    const wins = [window, ...(siteWin && siteWin !== window ? [siteWin] : [])];
    for (const w of wins) w.addEventListener('keydown', onKey, true);
    return () => { for (const w of wins) w.removeEventListener('keydown', onKey, true); };
  }, [areasMenu, creditOpen, siteWin]);

  // The X sits in the exact top-right corner (Xander, 2026-11-15), and moves down only as far as it
  // must to clear a header control it would cover: at phone widths, the template's menu button.
  // The header is sticky, so the controls stay put while the page scrolls; they are measured again
  // on a new page or a new size.
  const [closeTop, setCloseTop] = useState(CLOSE_INSET);
  /** The bottom of the site's (sticky) header: the spoke note sits below it, never over the nav. */
  const [headerBottom, setHeaderBottom] = useState(0);
  useEffect(() => {
    if (!siteWin) return;
    const measure = () => {
      const controls = [...siteWin.document.querySelectorAll('header a, header button, nav a, nav button')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0);
      setCloseTop(closeButtonTop(controls, siteWin.innerWidth));
      // The bar pinned at the top of the page: a <header> or, in the trade templates, a <nav>. Only
      // ones that start at the very top count, so a breadcrumb nav lower down doesn't.
      const bars = [...siteWin.document.querySelectorAll('header, nav')]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height > 0 && r.top <= 1);
      setHeaderBottom(Math.max(0, ...bars.map((r) => r.bottom)));
    };
    // Measured after the page draws, and again whenever the frame's page changes size: the frame's
    // own resize event doesn't always fire when the console window narrows (seen live at 390px,
    // where the X stayed on the menu button), so the console window's resize and a ResizeObserver
    // on the frame's page both trigger it too.
    const t = setTimeout(measure, 60);
    const late = setTimeout(measure, 600);
    siteWin.addEventListener('resize', measure);
    window.addEventListener('resize', measure);
    const RO = (siteWin as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver ?? ResizeObserver;
    const ro = new RO(() => measure());
    ro.observe(siteWin.document.documentElement);
    return () => {
      clearTimeout(t);
      clearTimeout(late);
      siteWin.removeEventListener('resize', measure);
      window.removeEventListener('resize', measure);
      ro.disconnect();
    };
  }, [siteWin, nodes]);

  // The Unsplash photo's "i" sits in the photo's own bottom-left corner (Xander, 2026-11-18). The
  // template draws the photo, so it is found on the page by its address (at whatever size the
  // template asked for), the first one down the page being the hero. The spot is relative to the
  // site's wrapper, which the icon's zero-height layer sits on top of, so it scrolls with the photo.
  const stockBase = model.stockPhoto ? stockPhotoBase(model.stockPhoto.url) : '';
  const [creditSpot, setCreditSpot] = useState<{ left: number; top: number } | null>(null);
  useEffect(() => {
    if (!siteWin || !stockBase) {
      setCreditSpot(null);
      return;
    }
    const measure = () => {
      const site = siteRef.current;
      if (!site) return;
      const s = site.getBoundingClientRect();
      const shown = [
        ...[...site.querySelectorAll('img')].filter((i) => (i.currentSrc || i.src || '').includes(stockBase)),
        ...[...site.querySelectorAll<HTMLElement>('[style*="background-image"]')].filter((el) => el.style.backgroundImage.includes(stockBase)),
      ]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width >= 120 && r.height >= 80)
        .sort((a, b) => a.top - b.top || b.width * b.height - a.width * a.height);
      const r = shown[0];
      const next = r ? creditIconSpot({ left: r.left - s.left, top: r.top - s.top, width: r.width, height: r.height }) : null;
      setCreditSpot((prev) => (prev && next && prev.left === next.left && prev.top === next.top ? prev : next));
    };
    const t = setTimeout(measure, 60);
    const late = setTimeout(measure, 600);
    siteWin.addEventListener('resize', measure);
    window.addEventListener('resize', measure);
    // The photo's own load moves it into place: images report it on the frame's document.
    siteWin.document.addEventListener('load', measure, true);
    const RO = (siteWin as unknown as { ResizeObserver?: typeof ResizeObserver }).ResizeObserver ?? ResizeObserver;
    const ro = new RO(() => measure());
    ro.observe(siteWin.document.documentElement);
    return () => {
      clearTimeout(t);
      clearTimeout(late);
      siteWin.removeEventListener('resize', measure);
      window.removeEventListener('resize', measure);
      siteWin.document.removeEventListener('load', measure, true);
      ro.disconnect();
    };
  }, [siteWin, nodes, stockBase]);

  // The Areas arrow lives in the frame's own document, beside the template's styles.
  useEffect(() => {
    const doc = siteWin?.document;
    if (!doc || doc.getElementById('lp-areas-caret')) return;
    const style = doc.createElement('style');
    style.id = 'lp-areas-caret';
    style.textContent = AREAS_CARET_CSS;
    doc.head.appendChild(style);
  }, [siteWin]);

  // Back closes it. Opening adds one history entry, so Back pops that entry and closes the preview
  // without leaving the console page. Closing any other way (Esc) takes the entry off again, so the
  // next Back does what it would have before the preview opened. Next 14.2 copies its own state into
  // the entry (its pushState patch), so popping it doesn't reload the page. The count keeps React's
  // dev double mount from taking the entry off between its two mounts.
  useEffect(() => {
    openPreviews += 1;
    if (!window.history.state?.jddLeadPreview) window.history.pushState({ jddLeadPreview: true }, '');
    let popped = false;
    const onPop = () => {
      popped = true;
      closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      openPreviews -= 1;
      window.removeEventListener('popstate', onPop);
      if (popped) return;
      setTimeout(() => {
        if (openPreviews === 0 && window.history.state?.jddLeadPreview) window.history.back();
      }, 0);
    };
  }, []);

  // Each page opens at its top.
  useEffect(() => {
    setAreasMenu(null);
    setCreditOpen(false);
    siteRef.current?.ownerDocument.defaultView?.scrollTo(0, 0);
  }, [route, visit]);

  function go(next: Route) {
    setRoute(next);
    setVisit((v) => v + 1);
  }

  function onClickCapture(e: ReactMouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    const a = target.closest('a');
    if (!a) {
      if (areasMenu && !target.closest('[data-lp-areas]')) setAreasMenu(null);
      return;
    }
    const href = a.getAttribute('href') ?? '';
    e.preventDefault();
    if (!href || /^(tel|mailto|sms):/i.test(href) || href.startsWith('#')) return;
    const r = routeOf(href);
    if (!r) return;
    const win = a.ownerDocument.defaultView;
    const wide = (win?.innerWidth ?? 0) >= LG;
    if (r.kind === 'areas' && wide && a.closest('nav') && model.towns.length) {
      const rect = a.getBoundingClientRect();
      setAreasMenu(areasMenu ? null : { left: rect.left, top: rect.bottom + 8 });
      return;
    }
    go(r);
  }

  function onMouseOverCapture(e: ReactMouseEvent<HTMLDivElement>) {
    const a = (e.target as HTMLElement).closest('a');
    if (!a || !a.closest('nav') || a.getAttribute('href') !== '/areas' || !model.towns.length) return;
    const win = a.ownerDocument.defaultView;
    if ((win?.innerWidth ?? 0) < LG) return;
    const rect = a.getBoundingClientRect();
    setAreasMenu({ left: rect.left, top: rect.bottom + 8 });
  }

  const frame = (
    <PreviewFrame brand={content.brand} mode="fluid">
      {/* The photo credit's layer: zero height, at the site's top-left, above the page but below
          its sticky header (z 40), and outside the wrapper that cancels link clicks. */}
      {model.stockPhoto && creditSpot && (
        <div style={{ position: 'relative', height: 0, zIndex: 40 }}>
          <PhotoCreditIcon photo={model.stockPhoto} left={creditSpot.left} top={creditSpot.top} open={creditOpen} onOpenChange={setCreditOpen} />
        </div>
      )}
      <div
        ref={attachSite}
        data-lp-site=""
        onClickCapture={onClickCapture}
        onMouseOverCapture={onMouseOverCapture}
        onSubmitCapture={(e) => e.preventDefault()}
        className="relative min-h-screen bg-bg font-sans text-ink"
      >
        {/* No element of the preview's own around a section: pageNodes wraps one only as the
            export does, so the template's sticky nav pins to the page. The key still changes on
            every visit, so each link draws the page anew. */}
        {nodes.map((n) => <Fragment key={`${visit}-${n.key}`}>{n.node}</Fragment>)}
        {areasMenu && (
          <div
            data-lp-areas=""
            onMouseLeave={() => setAreasMenu(null)}
            className="fixed z-[60] min-w-[260px] rounded-[14px] border border-rule bg-bg p-2 shadow-[0_24px_48px_-18px_rgba(0,0,0,0.35)]"
            style={{ left: areasMenu.left, top: areasMenu.top }}
          >
            <div className="px-3 pb-1.5 pt-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-inkSoft">{PREVIEW.areasWeServe}</div>
            <ul>
              {areasMenuTowns.map((t) => (
                <li key={t.town}>
                  {t.href ? (
                    <a href={t.href} className="block whitespace-nowrap rounded-[8px] px-3 py-[10px] text-[14.5px] font-semibold text-ink transition-colors hover:bg-bgSoft hover:text-accent">
                      {t.town}
                    </a>
                  ) : (
                    <span className="block whitespace-nowrap px-3 py-[10px] text-[14.5px] font-semibold text-inkSoft">{t.town}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </PreviewFrame>
  );

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-white" role="dialog" aria-modal="true" aria-label={lead.businessName}>
      {frame}
      {/* On a service-in-town page only (Xander, 2026-11-18): a small, calm note, fixed at the top
          right below the X and the site's header (so never over the nav on a phone), saying where
          such pages come from. Its words are PREVIEW.spokeNote. */}
      {route.kind === 'spoke' && page?.pageType === 'spoke' && (
        <aside
          data-lp-spoke-note=""
          role="note"
          className="fixed z-[121] w-[min(288px,calc(100vw-32px))] rounded-[12px] border px-3.5 py-2.5 text-[12.5px] leading-[1.45]"
          style={{
            top: Math.max(closeTop + 44 + 10, headerBottom + 10),
            right: 'max(16px, env(safe-area-inset-right, 0px))',
            background: 'var(--panel)',
            color: 'var(--fg-2)',
            borderColor: 'var(--rule)',
            boxShadow: '0 10px 28px -14px rgba(20,18,12,0.35)',
          }}
        >
          {PREVIEW.spokeNote}
        </aside>
      )}
      {/* The one thing over the site: a round X in the top-right corner, floating like a chat
          widget's launcher (Xander, 2026-11-15), in the console's own tokens. Esc and Back close
          it too. The colour presets session's Colors tab sits half-way down the right edge. */}
      <button
        type="button"
        aria-label={PREVIEW.closeLabel}
        title={PREVIEW.closeLabel}
        onClick={() => closeRef.current()}
        className="fixed right-[max(16px,env(safe-area-inset-right,0px))] z-[121] grid h-11 w-11 place-items-center rounded-full border transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          top: closeTop,
          background: 'var(--panel)',
          color: 'var(--fg)',
          borderColor: 'var(--rule)',
          outlineColor: 'var(--accent)',
          boxShadow: '0 10px 30px -8px rgba(20,18,12,0.45), 0 2px 6px rgba(20,18,12,0.12)',
        }}
      >
        <X size={18} weight="bold" />
      </button>
      {/* The Colors tab, half-way down the right edge (clear of the X), and its drawer above it. */}
      <ColorsDrawer
        placement="fixed"
        zIndex={121}
        open={colorsOpen}
        onOpenChange={setColorsOpen}
        presets={colorPresets}
        selectedId={colorSelected}
        currentPalette={content.brand.palette}
        brand={content.brand}
        thumb={nodes.slice(0, 2).map((n) => <div key={n.key}>{n.node}</div>)}
        onPick={pickColor}
        footer={colorSelected !== null && colorSelected === lead.colorPreset ? COLORS.savedToLead : undefined}
      />
    </div>,
    document.body,
  );
}
