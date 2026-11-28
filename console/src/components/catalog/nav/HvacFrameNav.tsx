'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameNav — the HVAC Full frame nav (Xander approved the canvas "HVAC Full frame template mockup"
// on 2026-11-28). Every Full frame page opens on a full-width photo, so the nav sits OVER it: the
// business name on a solid block (the template's one shape), the links on a light bar, and the phone
// as the one accent button. A page that opens without a photo (the privacy page) gets the same nav
// on a solid panel bar instead: the headers mark data-frame-top, and the nav floats only when one is
// on the page.
//
// The Services and Areas menus, the phone menu and the fit logic are HvacNav's and WashNav's (Xander
// 2026-11-10 / 2026-11-17): a chevron opens every service with its own page and every town page; on
// a phone the menu button opens the same links and a call button. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, List, X, CaretDown } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { BrandBox } from '@/lib/BrandBox';
import { useDisclosure } from '@/lib/disclosure';
import { useNavFit } from '@/lib/navFit';
import { linkedServices } from '@/lib/serviceLinks';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'hvac-frame-nav',
  category: 'nav',
  label: 'HVAC Full frame / Nav',
  consumes: ['images.nav.logoImage', 'brand.name', 'brand.phone', 'brand.phoneHref', 'nav', 'services.items', 'servicePages', 'areaPages', 'extensions.serviceArea'],
  sharedDeps: ['@/lib/BrandBox', '@/lib/navFit', '@phosphor-icons/react', '@/lib/editable', '@/lib/disclosure', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

const isServices = (href: string) => href === '/services';

/** Over the page's opening photo when it has one; a solid panel bar when it does not. */
const FLOAT_CSS =
  '.frame-nav{position:relative;z-index:50;background:var(--ink-panel)}' +
  'html:has([data-frame-top]) .frame-nav{position:absolute;left:0;right:0;top:0;background:transparent}';

export default function HvacFrameNav({
  content = CONTENT,
  currentPath,
}: {
  content?: SiteContent;
  /** This page's href (`/` or `/services`). wirePages and the studio pass it so the active link matches the page. */
  currentPath?: string;
}) {
  const { brand, nav } = content;
  const pages = linkedServices(content);
  const dd = useDisclosure({ hover: true });
  const towns = areaRefs(content);
  const ad = useDisclosure({ hover: true });
  const menuFor = (href: string) =>
    isServices(href) && pages.length > 0
      ? { d: dd, label: 'Services menu', items: pages.map((p) => ({ key: p.slug, href: p.href!, text: <E p={`services.items.${p.index}.t`}>{p.t}</E> })) }
      : href === '/areas' && towns.length > 0
        ? { d: ad, label: 'Areas menu', items: towns.map((a) => ({ key: a.slug, href: areaHref(a.slug), text: <>{a.town}</> })) }
        : null;
  const mm = useDisclosure({ lockScroll: true });
  // The bar's groups never overlap: it grows, then collapses step by step (lib/navFit.ts).
  const fit = useNavFit<HTMLElement>();
  const linkCls =
    'rounded-[8px] px-3.5 py-2 text-[15px] font-semibold text-ink transition-colors hover:bg-bgSoft aria-[current=page]:bg-bgSoft aria-[current=page]:text-accent';
  const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

  return (
    <nav ref={fit} className="frame-nav z-50 group/bar" {...mm.root}>
      <style>{FLOAT_CSS}</style>
      <div className="mx-auto flex h-[80px] max-w-[1280px] items-center gap-3 px-4 sm:px-6 md:h-[96px] xl:px-12">
        <a
          href="/"
          data-nav-group="brand"
          className="flex min-w-0 items-center gap-[10px] rounded-[6px] bg-inkPanel px-3.5 py-2.5 text-onInk lg:shrink-0 group-data-[fit~=wrap]/bar:shrink"
        >
          <BrandBox content={content} mark="monogram" radius="rounded-[7px]" />
          <span className="min-w-0 font-heading text-[17px] font-bold leading-none tracking-[-0.01em] md:text-[19px] lg:whitespace-nowrap group-data-[fit~=wrap]/bar:whitespace-normal">
            <E p="brand.name">{brand.name}</E>
          </span>
        </a>

        <div data-nav-group="links" className="ml-auto hidden shrink-0 items-center gap-0.5 rounded-[12px] bg-bg p-1.5 lg:flex group-data-[fit~=menu]/bar:hidden">
          {nav.map((item, i) => {
            const link = (
              <a
                key={item.href + i}
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={linkCls}
              >
                <E p={`nav.${i}.label`}>{item.label}</E>
              </a>
            );
            const menu = menuFor(item.href);
            if (!menu) return link;
            return (
              <span key={item.href + i} className="relative flex items-center" {...menu.d.root}>
                {link}
                <button
                  {...menu.d.button}
                  aria-label={menu.label}
                  className={`-ml-1.5 grid h-8 w-[24px] place-items-center rounded-md text-inkSoft transition-colors hover:text-accent aria-expanded:text-accent ${focusRing}`}
                >
                  <CaretDown size={13} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${menu.d.open ? 'rotate-180' : ''}`} />
                </button>
                <div
                  {...menu.d.panel}
                  className="shadow-brand-3 absolute right-0 top-[calc(100%+14px)] z-40 min-w-[280px] rounded-[14px] border border-rule bg-bg p-2 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:content-['']"
                >
                  <ul>
                    {menu.items.map((s) => (
                      <li key={s.key}>
                        <a
                          href={s.href}
                          aria-current={currentPath === s.href ? 'page' : undefined}
                          className={`block whitespace-nowrap rounded-[8px] px-3 py-[11px] text-[14.5px] font-semibold text-ink transition-colors hover:bg-bgSoft hover:text-accent aria-[current=page]:text-accent ${focusRing}`}
                        >
                          {s.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </span>
            );
          })}
        </div>

        <div data-nav-group="actions" className="ml-auto flex shrink-0 items-center gap-2.5 lg:ml-0">
          <a
            href={brand.phoneHref}
            className="hidden min-h-[52px] items-center gap-2 rounded-[12px] bg-accent px-5 text-[15px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] lg:flex group-data-[fit~=phone]/bar:hidden"
          >
            <Phone size={17} weight="fill" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <a
            href={brand.phoneHref}
            aria-label={`Call ${brand.phone}`}
            className="grid h-[46px] w-[46px] place-items-center rounded-[12px] bg-accent text-accentFg lg:hidden group-data-[fit~=phone]/bar:grid"
          >
            <Phone size={19} weight="fill" aria-hidden="true" />
          </a>
          <button
            {...mm.button}
            aria-label={mm.open ? 'Close menu' : 'Open menu'}
            className={`grid h-[46px] w-[46px] place-items-center rounded-[12px] bg-bg text-ink lg:hidden group-data-[fit~=menu]/bar:grid ${focusRing}`}
          >
            {mm.open ? <X size={20} weight="bold" aria-hidden="true" /> : <List size={20} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Phone menu: the same links, in the server HTML, shown when the menu button opens it. */}
      <div
        {...mm.panel}
        data-lenis-prevent=""
        className="shadow-brand-3 absolute inset-x-3 top-full max-h-[calc(100dvh-90px)] overflow-y-auto overscroll-contain rounded-[16px] bg-bg px-5 pb-[22px] pt-2 lg:hidden group-data-[fit~=menu]/bar:[&:not([hidden])]:block"
      >
        <ul>
          {nav.map((item, i) => (
            <li key={item.href + i}>
              <a
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={`block border-b border-rule px-1 py-[15px] font-heading text-[18px] font-bold text-ink aria-[current=page]:text-accent ${focusRing}`}
              >
                <E p={`nav.${i}.label`}>{item.label}</E>
              </a>
              {menuFor(item.href) && (
                <ul className="border-b border-rule py-1.5 pl-4">
                  {menuFor(item.href)!.items.map((s) => (
                    <li key={s.key}>
                      <a
                        href={s.href}
                        aria-current={currentPath === s.href ? 'page' : undefined}
                        className={`block border-l-2 border-rule py-3 pl-3 text-[15px] font-semibold text-inkSoft transition-colors hover:border-accent hover:text-accent aria-[current=page]:border-accent aria-[current=page]:text-accent ${focusRing}`}
                      >
                        {s.text}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <a
          href={brand.phoneHref}
          className="mt-[18px] flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[12px] bg-accent px-5 font-heading text-[17px] font-bold text-accentFg"
        >
          <Phone size={18} weight="fill" aria-hidden="true" />
          Call <E p="brand.phone">{brand.phone}</E>
        </a>
      </div>
    </nav>
  );
}
