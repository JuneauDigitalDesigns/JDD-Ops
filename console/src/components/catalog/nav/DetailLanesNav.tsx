'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesNav — the Car detailing Lanes template's nav (Xander approved the canvas "Car detailing
// Lanes template mockup" on 2026-11-28). A sticky white bar with one hairline under it: the mark, the
// name and the tagline; the links (route links from content.nav); the phone as plain text in the
// heading face with an accent icon; "Book a detail" as the accent button to the contact page.
//
// The Services and Areas menus and the phone menu are DetailNav's, word for word and behaviour for
// behaviour (lib/disclosure, lib/navFit): "Services" stays a link to /services with a chevron beside
// it that opens every service with its own page; "Areas" opens the site's town pages; on a phone the
// menu button opens the links and a call button. Every item is a plain link in the server HTML.
//
// Every colour is a palette token. No drawn graphics.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, List, X, CaretDown } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { BrandBox } from '@/lib/BrandBox';
import { useDisclosure } from '@/lib/disclosure';
import { useNavFit } from '@/lib/navFit';
import { linkedServices } from '@/lib/serviceLinks';
import { areaRefs, areaHref, isOwnTrade } from '@/lib/townLinks';

export const meta = {
  id: 'detail-lanes-nav',
  category: 'nav',
  label: 'Car Detailing Lanes / Nav',
  consumes: ['images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'nav', 'services.items', 'servicePages', 'areaPages', 'extensions.serviceArea'],
  sharedDeps: ['@/lib/BrandBox', '@/lib/navFit', '@phosphor-icons/react', '@/lib/editable', '@/lib/disclosure', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

const isServices = (href: string) => href === '/services';
const ACCENT_TEXT = 'text-[color:var(--accent-text)]';

export default function DetailLanesNav({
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
  const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const linkCls = `rounded-[4px] px-3.5 py-2.5 text-[16px] font-medium text-inkSoft transition-colors hover:bg-bgSoft hover:text-ink aria-[current=page]:text-ink ${focusRing}`;

  return (
    <nav ref={fit} className="sticky top-0 z-50 group/bar border-b border-rule bg-bg" {...mm.root}>
      <div className="mx-auto flex h-[68px] w-fit min-w-[min(100%,1248px)] max-w-full items-center gap-2.5 px-5 sm:gap-6 sm:px-8 md:h-[84px] lg:px-12">
        <a href="/" data-nav-group="brand" className="flex min-w-0 items-center gap-[11px] lg:shrink-0 group-data-[fit~=wrap]/bar:shrink">
          <BrandBox content={content} mark="monogram" radius="rounded-[4px]" />
          <span className="min-w-0 font-heading text-[18px] font-bold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[20px] lg:shrink-0 lg:whitespace-nowrap group-data-[fit~=wrap]/bar:shrink group-data-[fit~=wrap]/bar:whitespace-normal">
            <E p="brand.name">{brand.name}</E>
            {brand.tagline && (
              <small className="mt-1 hidden font-sans text-[13px] font-normal tracking-normal text-inkSoft lg:block">
                <E p="brand.tagline">{brand.tagline}</E>
              </small>
            )}
          </span>
        </a>

        <div data-nav-group="links" className="ml-auto hidden shrink-0 items-center gap-0.5 lg:flex group-data-[fit~=menu]/bar:hidden">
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
                  className={`-ml-2 grid h-8 w-[26px] place-items-center rounded-[4px] text-inkSoft transition-colors hover:text-ink aria-expanded:text-ink ${focusRing}`}
                >
                  <CaretDown size={14} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${menu.d.open ? 'rotate-180' : ''}`} />
                </button>
                <div
                  {...menu.d.panel}
                  className="shadow-brand-3 absolute left-0 top-[calc(100%+12px)] z-40 min-w-[280px] rounded-[4px] border border-rule bg-bg p-2 before:absolute before:inset-x-0 before:-top-3.5 before:h-3.5 before:content-['']"
                >
                  <ul>
                    {menu.items.map((s) => (
                      <li key={s.key}>
                        <a
                          href={s.href}
                          aria-current={currentPath === s.href ? 'page' : undefined}
                          className={`block whitespace-nowrap rounded-[4px] px-3 py-[11px] text-[15px] font-medium text-ink transition-colors hover:bg-bgSoft hover:text-[color:var(--accent-text)] aria-[current=page]:text-[color:var(--accent-text)] ${focusRing}`}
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

        <div data-nav-group="actions" className="ml-auto flex shrink-0 items-center gap-2 sm:gap-[18px] lg:ml-3">
          <a href={brand.phoneHref} className="hidden items-center gap-2 font-heading text-[17px] font-bold tracking-[-0.01em] text-ink xl:flex group-data-[fit~=phone]/bar:hidden">
            <Phone size={17} weight="fill" className={ACCENT_TEXT} aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <a
            href={brand.phoneHref}
            aria-label={`Call ${brand.phone}`}
            className="grid h-[44px] w-[44px] place-items-center rounded-[4px] bg-accent text-accentFg xl:hidden group-data-[fit~=phone]/bar:grid"
          >
            <Phone size={19} weight="fill" aria-hidden="true" />
          </a>
          <a
            href="/contact"
            className="hidden min-h-[48px] items-center whitespace-nowrap rounded-[4px] bg-accent px-[22px] text-[16px] font-semibold text-accentFg transition-[filter] hover:brightness-110 sm:inline-flex"
          >
            {isOwnTrade(content, 'Car Detailing') ? 'Book a detail' : 'Get a quote'}
          </a>
          <button
            {...mm.button}
            aria-label={mm.open ? 'Close menu' : 'Open menu'}
            className={`grid h-[44px] w-[44px] shrink-0 place-items-center rounded-[4px] border border-rule text-ink transition-colors aria-expanded:text-ink lg:hidden group-data-[fit~=menu]/bar:grid ${focusRing}`}
          >
            {mm.open ? <X size={20} weight="bold" aria-hidden="true" /> : <List size={20} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Phone menu: the same links, in the server HTML, shown when the menu button opens it. */}
      <div
        {...mm.panel}
        data-lenis-prevent=""
        className="shadow-brand-3 absolute inset-x-0 top-full max-h-[calc(100dvh-68px)] overflow-y-auto overscroll-contain border-b border-rule bg-bg px-5 pb-[22px] pt-2 md:max-h-[calc(100dvh-84px)] lg:hidden group-data-[fit~=menu]/bar:[&:not([hidden])]:block"
      >
        <ul>
          {nav.map((item, i) => (
            <li key={item.href + i}>
              <a
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={`block border-b border-rule px-1 py-[15px] font-heading text-[19px] font-bold tracking-[-0.02em] text-ink aria-[current=page]:text-[color:var(--accent-text)] ${focusRing}`}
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
                        className={`block border-l-2 border-rule py-3 pl-3 text-[15px] font-medium text-inkSoft transition-colors hover:border-accent hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink ${focusRing}`}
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
          className="mt-[18px] flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[4px] bg-accent px-5 text-[17px] font-semibold text-accentFg"
        >
          <Phone size={18} weight="fill" aria-hidden="true" />
          Call <E p="brand.phone">{brand.phone}</E>
        </a>
      </div>
    </nav>
  );
}
