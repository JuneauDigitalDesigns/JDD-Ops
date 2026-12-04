'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskNav — Plumbing Front desk (canvas "Plumbing Front desk template mockup", approved
// 2026-11-28). On white with a hairline under it: the name with the tagline under it, the route
// links (Services and Areas open their menus, as every plumbing nav does), the phone as plain
// text with the accent icon, and Plumbing Standard's "Get a plumber" as the accent button to the
// contact page. On a phone: the call button and the menu button.
//
// Behaviour (menus, focus, Escape, the bar collapsing step by step) is the shared useDisclosure and
// useNavFit, exactly as PlumbingNav and RoofingHorizonNav use them. Every colour is a palette token.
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
  id: 'plumbing-desk-nav',
  category: 'nav',
  label: 'Plumbing / Front desk nav',
  consumes: ['images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'nav', 'services.items', 'servicePages', 'areaPages', 'extensions.serviceArea'],
  sharedDeps: ['@/lib/BrandBox', '@/lib/navFit', '@phosphor-icons/react', '@/lib/editable', '@/lib/disclosure', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

const isServices = (href: string) => href === '/services';

export default function PlumbingDeskNav({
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
  const fit = useNavFit<HTMLElement>();
  const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const linkCls =
    `rounded-[6px] px-3.5 py-2.5 text-[16px] font-semibold text-inkSoft transition-colors hover:bg-bgSoft hover:text-ink aria-[current=page]:text-ink ${focusRing}`;

  return (
    <nav ref={fit} className="sticky top-0 z-50 group/bar border-b border-rule bg-bg" {...mm.root}>
      <div className="mx-auto flex h-[68px] w-fit min-w-[min(100%,1280px)] max-w-full items-center gap-3 px-5 sm:gap-6 sm:px-8 md:h-[88px] lg:px-12">
        <a href="/" data-nav-group="brand" className="flex min-w-0 items-center gap-2.5 lg:shrink-0 group-data-[fit~=wrap]/bar:shrink">
          <BrandBox content={content} mark="monogram" radius="rounded-[6px]" size="sm" ring />
          <span className="min-w-0 lg:shrink-0 lg:whitespace-nowrap group-data-[fit~=wrap]/bar:shrink group-data-[fit~=wrap]/bar:whitespace-normal">
            <span className="block truncate font-heading text-[18px] font-extrabold leading-[1.1] tracking-[-0.015em] text-ink sm:text-[21px] md:text-[25px]">
              <E p="brand.name">{brand.name}</E>
            </span>
            {brand.tagline && (
              <small className="mt-0.5 hidden text-[13px] font-medium text-inkSoft md:block">
                <E p="brand.tagline">{brand.tagline}</E>
              </small>
            )}
          </span>
        </a>

        <div data-nav-group="links" className="ml-auto hidden shrink-0 items-center gap-0.5 lg:flex group-data-[fit~=menu]/bar:hidden">
          {nav.map((item, i) => {
            const link = (
              <a key={item.href + i} href={item.href} aria-current={currentPath && item.href === currentPath ? 'page' : undefined} className={linkCls}>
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
                  className={`-ml-2 grid h-9 w-7 place-items-center rounded-[6px] text-inkSoft transition-colors hover:text-ink aria-expanded:text-ink ${focusRing}`}
                >
                  <CaretDown size={14} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${menu.d.open ? 'rotate-180' : ''}`} />
                </button>
                <div
                  {...menu.d.panel}
                  className="shadow-brand-3 absolute left-0 top-[calc(100%+14px)] z-40 min-w-[280px] rounded-[8px] border border-rule bg-bg p-2 before:absolute before:inset-x-0 before:-top-4 before:h-4 before:content-['']"
                >
                  <ul>
                    {menu.items.map((s) => (
                      <li key={s.key}>
                        <a
                          href={s.href}
                          aria-current={currentPath === s.href ? 'page' : undefined}
                          className={`block whitespace-nowrap rounded-[6px] px-3 py-[11px] text-[15.5px] font-semibold text-ink transition-colors hover:bg-bgSoft aria-[current=page]:text-[color:var(--accent-text)] ${focusRing}`}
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

        <div data-nav-group="actions" className="ml-auto flex shrink-0 items-center gap-2 sm:gap-4 lg:ml-3">
          <a
            href={brand.phoneHref}
            className={`hidden items-center gap-2 whitespace-nowrap font-heading text-[17px] font-extrabold tracking-[-0.01em] text-ink transition-colors hover:text-[color:var(--accent-text)] xl:inline-flex group-data-[fit~=phone]/bar:hidden ${focusRing}`}
          >
            <Phone size={17} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <a
            href={brand.phoneHref}
            aria-label={`Call ${brand.phone}`}
            className={`grid h-12 w-12 place-items-center rounded-[6px] bg-accent text-accentFg xl:hidden group-data-[fit~=phone]/bar:grid ${focusRing}`}
          >
            <Phone size={20} weight="fill" aria-hidden="true" />
          </a>
          <a
            href="/contact"
            className={`hidden items-center whitespace-nowrap rounded-[6px] bg-accent px-[22px] py-3.5 text-[16px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 sm:inline-flex ${focusRing}`}
          >
            {isOwnTrade(content, 'Plumbing') ? 'Get a plumber' : 'Get a quote'}
          </a>
          <button
            {...mm.button}
            aria-label={mm.open ? 'Close menu' : 'Open menu'}
            className={`grid h-12 w-12 place-items-center rounded-[6px] border border-rule text-ink lg:hidden group-data-[fit~=menu]/bar:grid ${focusRing}`}
          >
            {mm.open ? <X size={21} weight="bold" aria-hidden="true" /> : <List size={21} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Phone menu: the same links, in the server HTML, shown when the menu button opens it. */}
      <div
        {...mm.panel}
        data-lenis-prevent=""
        className="shadow-brand-3 absolute inset-x-0 top-full max-h-[calc(100dvh-68px)] overflow-y-auto overscroll-contain border-b border-rule bg-bg px-5 pb-[22px] pt-2 md:max-h-[calc(100dvh-88px)] lg:hidden group-data-[fit~=menu]/bar:[&:not([hidden])]:block"
      >
        <ul>
          {nav.map((item, i) => (
            <li key={item.href + i}>
              <a
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={`block border-b border-rule px-1 py-[15px] font-heading text-[20px] font-extrabold tracking-[-0.01em] text-ink aria-[current=page]:text-[color:var(--accent-text)] ${focusRing}`}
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
                        className={`block py-3 text-[16px] font-semibold text-inkSoft transition-colors hover:text-ink aria-[current=page]:text-[color:var(--accent-text)] ${focusRing}`}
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
        <a href={brand.phoneHref} className="mt-[18px] flex w-full items-center justify-center gap-2.5 rounded-[6px] bg-accent px-5 py-4 text-[18px] font-bold text-accentFg">
          <Phone size={19} weight="fill" aria-hidden="true" />
          Call <E p="brand.phone">{brand.phone}</E>
        </a>
      </div>
    </nav>
  );
}
