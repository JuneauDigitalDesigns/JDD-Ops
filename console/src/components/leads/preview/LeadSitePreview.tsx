'use client';
// The lead's site preview, full screen over the console (mockup v3.3, Xander 2026-11-14).
//
// Rendered in the browser from the trade's template by the Studio's own pieces: the template's
// composition (vertical-templates.tsx), composePage and the catalog (categories.tsx), inside a
// PreviewFrame iframe so the template's breakpoints answer to the Computer / Phone width. The
// content is lib/lead-preview.ts's: the lead's real facts, photos and reviews, template
// placeholders everywhere else. Nothing here is saved, exported or carried over.
//
// It's a local, screen-shared demo: every link inside is caught and turned into a page change.
//   /                       home            /services, /about, /contact   those template pages
//   /services/<slug>        the one mock service page, with that service's name
//   /areas                  the template's "Areas we serve" index
//   /areas/<slug>           the one mock town page, with that town's name
// The nav's "Areas" item opens a menu of the lead's towns on a computer width; on a phone it opens
// the index. Both list the towns as the template's areasIndex does: the main city links home (L4)
// and has no mock page. Every link is a fresh page, as on the live site, so an open phone menu
// closes even on a link to the page it is on. tel:, mailto:, outside links and forms do nothing.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import PreviewFrame from '@/app/c/[slug]/build/PreviewFrame';
import { buildCategories } from '@/app/c/[slug]/build/categories';
import { composePage } from '@/app/c/[slug]/build/compose-page';
import { verticalServicePage, verticalTemplateFor } from '@/app/c/[slug]/build/vertical-templates';
import type { PageInstance, SiteComposition } from '@/lib/pages';
import { buildLeadPreview } from '@/lib/lead-preview';
import { areasIndex } from '@/lib/townLinks';
import { PREVIEW } from '@/lib/lead-sales-ui-copy';
import type { QueuedLead } from '@/lib/leadTypes';

type Route = { kind: 'home' | 'services' | 'about' | 'contact' | 'areas' } | { kind: 'service' | 'town'; slug: string };
type Device = 'desk' | 'phone';

const PHONE_WIDTH = 390;
/** Tailwind's lg: the template navs show their desktop links from here up. */
const LG = 1024;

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
  if (parts[0] === 'areas') return parts[1] ? { kind: 'town', slug: parts[1] } : { kind: 'areas' };
  if (parts[0] === 'about') return { kind: 'about' };
  if (parts[0] === 'contact') return { kind: 'contact' };
  return { kind: 'home' };
}

/** Outlines for "Mark what's real", inside the iframe. */
const MARK_CSS = `
[data-lp="real"]{outline:2px solid #2f9e62 !important;outline-offset:2px}
[data-lp="tmpl"]{outline:2px dashed #c8842a !important;outline-offset:2px}
img[data-lp]{outline-offset:-3px !important}
`;

function markReal(body: HTMLElement, on: boolean, realText: string[], realImages: string[]) {
  const doc = body.ownerDocument;
  doc.querySelectorAll('[data-lp]').forEach((el) => el.removeAttribute('data-lp'));
  if (!on) return;
  const needles = realText.map((s) => s.toLowerCase()).filter((s) => s.length >= 2);
  const site = body.querySelector('[data-lp-site]');
  if (!site) return;
  site.querySelectorAll('img').forEach((img) => {
    const src = img.currentSrc || img.src;
    img.setAttribute('data-lp', realImages.some((u) => src === u || src.startsWith(u)) ? 'real' : 'tmpl');
  });
  const walker = doc.createTreeWalker(site, NodeFilter.SHOW_TEXT);
  const seen = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.textContent ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
    const el = n.parentElement;
    if (!el || text.length < 2 || seen.has(el) || el.closest('[data-lp-skip]')) continue;
    seen.add(el);
    const real = needles.some((s) => text.includes(s) || (s.includes(text) && text.length >= 4));
    el.setAttribute('data-lp', real ? 'real' : 'tmpl');
  }
}

export default function LeadSitePreview({ lead, onClose }: { lead: QueuedLead; onClose: () => void }) {
  const model = useMemo(() => buildLeadPreview(lead), [lead]);
  const { content, vertical } = model;
  const categories = useMemo(() => buildCategories(content), [content]);
  const vt = verticalTemplateFor(vertical);
  const comp = useMemo<SiteComposition | null>(() => vt?.build() ?? null, [vt]);

  const [route, setRoute] = useState<Route>({ kind: 'home' });
  // Bumped by every link: the page is drawn anew, as a live site reloads it (the phone menu closes).
  const [visit, setVisit] = useState(0);
  const [device, setDevice] = useState<Device>('desk');
  const [mark, setMark] = useState(false);
  const [areasMenu, setAreasMenu] = useState<{ left: number; top: number } | null>(null);
  const siteRef = useRef<HTMLDivElement | null>(null);
  // The window of the frame the site is drawn in (a new one when Computer/Phone remounts the frame).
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
      case 'areas':
        if (!vt.areasIndexSections) return byType('home');
        return { route: 'areas', pageType: 'areas', label: PREVIEW.areas, templateId: `${vertical}:areas`, navVisible: true, sections: vt.areasIndexSections() };
    }
    return null;
  }, [comp, vt, route, model, vertical]);

  // The computer Areas menu: the Areas page's own list (main city home, each other town its page).
  const areasMenuTowns = useMemo(() => areasIndex(content), [content]);

  const nodes = useMemo(() => (page && comp ? composePage(page, comp.chrome, categories, content) : []), [page, comp, categories, content]);

  const pageLabel =
    route.kind === 'service' ? model.services.find((s) => s.slug === route.slug)?.name ?? ''
    : route.kind === 'town' ? model.towns.find((t) => t.slug === route.slug)?.town ?? ''
    : page?.label ?? '';

  // Esc closes, before the sales tool or the lead card see it. The site runs in its own frame, and
  // after a click in it the focus is the frame's body, so the frame's window listens too: the
  // console window never sees that key, and neither does the site's wrapper (2026-11-14 click-through).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (areasMenu) setAreasMenu(null);
      else closeRef.current();
    };
    const wins = [window, ...(siteWin && siteWin !== window ? [siteWin] : [])];
    for (const w of wins) w.addEventListener('keydown', onKey, true);
    return () => { for (const w of wins) w.removeEventListener('keydown', onKey, true); };
  }, [areasMenu, siteWin]);

  // Each page opens at its top.
  useEffect(() => {
    setAreasMenu(null);
    siteRef.current?.ownerDocument.defaultView?.scrollTo(0, 0);
  }, [route, device]);

  // "Mark what's real", re-run whenever the page changes under it.
  useEffect(() => {
    const el = siteRef.current;
    if (!el) return;
    const body = el.ownerDocument.body;
    let style = el.ownerDocument.getElementById('lp-mark-css');
    if (!style) {
      style = el.ownerDocument.createElement('style');
      style.id = 'lp-mark-css';
      style.textContent = MARK_CSS;
      el.ownerDocument.head.appendChild(style);
    }
    const run = () => markReal(body, mark, model.realText, model.realImages);
    const t = setTimeout(run, 60);
    const later = setTimeout(run, 600); // late images
    return () => { clearTimeout(t); clearTimeout(later); };
  }, [mark, nodes, model, device]);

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

  const barBtn = (on: boolean): CSSProperties => ({
    background: on ? '#f4ecd8' : 'transparent',
    color: on ? '#14120c' : 'rgba(244,236,216,.72)',
  });

  const frame = (
    <PreviewFrame brand={content.brand} mode="fluid">
      <div
        ref={attachSite}
        data-lp-site=""
        onClickCapture={onClickCapture}
        onMouseOverCapture={onMouseOverCapture}
        onSubmitCapture={(e) => e.preventDefault()}
        className="relative min-h-screen bg-bg font-sans text-ink"
      >
        <div data-lp-skip="" className="bg-[#14120c] px-3 py-1.5 text-center text-[11.5px] font-medium text-[#f4ecd8]">
          {PREVIEW.sample}
        </div>
        {nodes.map((n) => <div key={`${visit}-${page?.route ?? ''}-${n.key}`}>{n.node}</div>)}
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
    <div className="fixed inset-0 z-[120] flex flex-col" style={{ background: '#2a2e35' }} role="dialog" aria-modal="true" aria-label={`${PREVIEW.chip}: ${lead.businessName}`}>
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-3.5 py-2 text-[13px]" style={{ background: '#14120c', color: '#f4ecd8' }}>
        <span className="mono rounded-[5px] px-1.5 py-1 text-[10.5px] font-semibold uppercase leading-none tracking-[0.06em]" style={{ background: 'var(--accent-2)', color: '#fff8ef' }}>
          {PREVIEW.chip}
        </span>
        <span className="font-semibold">{lead.businessName}</span>
        <span style={{ color: 'rgba(244,236,216,.6)' }}>{pageLabel}</span>
        <span className="flex-1" />
        {mark && (
          <span className="flex items-center gap-3.5 text-[11.5px]" style={{ color: 'rgba(244,236,216,.8)' }}>
            <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-[3px]" style={{ background: '#2f9e62' }} />{PREVIEW.theirs}</span>
            <span className="flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-[3px]" style={{ border: '2px dashed #c8842a' }} />{PREVIEW.template}</span>
          </span>
        )}
        <label className="flex cursor-pointer items-center gap-1.5 text-[12.5px]" style={{ color: 'rgba(244,236,216,.85)' }}>
          <input type="checkbox" checked={mark} onChange={(e) => setMark(e.target.checked)} style={{ accentColor: 'var(--accent-2)' }} />
          {PREVIEW.markReal}
        </label>
        <div className="flex overflow-hidden rounded-[8px] border" style={{ borderColor: 'rgba(244,236,216,.25)' }} role="group">
          <button type="button" aria-pressed={device === 'desk'} onClick={() => setDevice('desk')} className="px-3 py-1.5 text-[12.5px] font-semibold" style={barBtn(device === 'desk')}>{PREVIEW.computer}</button>
          <button type="button" aria-pressed={device === 'phone'} onClick={() => setDevice('phone')} className="px-3 py-1.5 text-[12.5px] font-semibold" style={barBtn(device === 'phone')}>{PREVIEW.phone}</button>
        </div>
        <button type="button" onClick={onClose} className="rounded-[7px] border px-2.5 py-1 text-[12.5px]" style={{ borderColor: 'rgba(244,236,216,.3)', color: '#f4ecd8' }}>
          {PREVIEW.close}
        </button>
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden p-4">
        <div
          className="h-full overflow-hidden bg-white"
          style={device === 'phone'
            ? { width: PHONE_WIDTH + 16, borderRadius: 30, border: '8px solid #0b0c0e' }
            : { width: '100%', borderRadius: 6 }}
        >
          {frame}
        </div>
      </div>
    </div>,
    document.body,
  );
}
