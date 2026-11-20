'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnNav — "seasonal / organic / airy" nav, premium pass (2026-11-09, approved mockup).
// Sticky blurred paper bar: accent-bar logo mark + brand name/tagline, route links (from
// content.nav, so multi-page export's navLinksFor stays authoritative) with an accent underline
// that grows from the left, the phone in the display face, and the accent "Get a quote" button to
// the contact page (D7). The nav phone is a tel: link.
//
// Services menu + phone menu (Xander 2026-11-10, service-pages mockup): "Services" stays a link to
// /services; a chevron button beside it opens every service that has its own page, in
// services.items order (a section-only service is linked from nowhere), in a soft rounded panel.
// On a phone a menu button opens Home/Services(+ each service page)/About/Contact and a call
// button. Behaviour (aria, focus, Escape) is the shared useDisclosure; every item is a plain link
// in the server HTML. The old note that the burger "opens nothing" no longer holds: it is a real
// menu now; to make room for it the brand name drops to 16px on a phone and wraps rather than
// truncating, so nothing overflows at 375px.
//
// Every colour is a palette token: the mark reads --accent-bar, the bar reads bg/rule, so the
// Studio's brand pane and per-section overrides reach all of it. On a phone the number becomes an
// icon button and the CTA a compact nowrap pill. Fixed design, no skin.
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
  id: 'lawn-nav',
  category: 'nav',
  label: 'Lawn / Nav',
  consumes: ['images.nav.logoImage', 'brand.name', 'brand.tagline', 'brand.phone', 'brand.phoneHref', 'nav', 'services.items', 'servicePages', 'areaPages', 'extensions.serviceArea'],
  sharedDeps: ['@/lib/BrandBox', '@/lib/navFit', '@phosphor-icons/react', '@/lib/editable', '@/lib/disclosure', '@/lib/serviceLinks', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

const isServices = (href: string) => href === '/services';

export default function LawnNav({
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
  // The Areas menu (2026-11-17): the site's town pages, opened beside "Areas" exactly as Services
  // is, and only when the site has any. Each menu is its own disclosure.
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
    'group relative px-[13px] py-2 text-[14.5px] font-semibold text-inkSoft transition-colors hover:text-ink aria-[current=page]:text-ink';
  const underline = (
    <span
      className="absolute bottom-1 left-[13px] right-[13px] h-0.5 origin-left scale-x-0 rounded-full bg-accent transition-transform duration-300 group-hover:scale-x-100 group-aria-[current=page]:scale-x-100"
      aria-hidden="true"
    />
  );
  const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

  return (
    <nav
      ref={fit}
      className="sticky top-0 z-50 group/bar border-b border-rule backdrop-blur-md"
      style={{ background: 'color-mix(in srgb, var(--bg) 92%, transparent)' }}
      {...mm.root}
    >
      <div className="mx-auto flex h-[64px] w-fit min-w-[min(100%,1120px)] max-w-full items-center gap-3 px-5 sm:gap-7 sm:px-6 md:h-[74px]">
        <a href="/" data-nav-group="brand" className="flex min-w-0 items-center gap-[11px] lg:shrink-0 group-data-[fit~=wrap]/bar:shrink">
          <BrandBox content={content} mark="monogram" radius="rounded-[14px]" ring />
          <span className="min-w-0 font-heading text-[16px] font-extrabold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[19px] md:text-[22px] lg:shrink-0 lg:whitespace-nowrap group-data-[fit~=wrap]/bar:shrink group-data-[fit~=wrap]/bar:whitespace-normal">
            <E p="brand.name">{brand.name}</E>
            {brand.tagline && (
              <small className="mt-1 hidden font-sans text-[11px] font-medium tracking-[0.04em] text-inkSoft lg:block">
                <E p="brand.tagline">{brand.tagline}</E>
              </small>
            )}
          </span>
        </a>

        <div data-nav-group="links" className="ml-2 hidden shrink-0 items-center gap-1 lg:flex group-data-[fit~=menu]/bar:hidden">
          {nav.map((item, i) => {
            const link = (
              <a
                key={item.href + i}
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={linkCls}
              >
                <E p={`nav.${i}.label`}>{item.label}</E>
                {underline}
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
                  className={`-ml-2.5 grid h-8 w-[26px] place-items-center rounded-full text-inkSoft transition-colors hover:text-accent aria-expanded:text-accent ${focusRing}`}
                >
                  <CaretDown size={14} weight="bold" aria-hidden="true" className={`transition-transform duration-200 ${menu.d.open ? 'rotate-180' : ''}`} />
                </button>
                <div
                  {...menu.d.panel}
                  className="shadow-brand-3 absolute left-0 top-[calc(100%+12px)] z-40 min-w-[280px] rounded-[22px] border border-rule bg-bg p-2 before:absolute before:inset-x-0 before:-top-3.5 before:h-3.5 before:content-['']"
                >
                  <ul>
                    {menu.items.map((s) => (
                      <li key={s.key}>
                        <a
                          href={s.href}
                          aria-current={currentPath === s.href ? 'page' : undefined}
                          className={`block whitespace-nowrap rounded-[14px] px-3.5 py-[11px] text-[14.5px] font-semibold text-ink transition-colors hover:bg-bgSoft hover:text-accent aria-[current=page]:text-accent ${focusRing}`}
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

        <div data-nav-group="actions" className="ml-auto flex shrink-0 items-center gap-2 sm:gap-[18px]">
          <a href={brand.phoneHref} className="hidden items-center gap-2 font-heading text-[19px] font-bold text-ink xl:flex group-data-[fit~=phone]/bar:hidden">
            <Phone size={18} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <a
            href={brand.phoneHref}
            aria-label={`Call ${brand.phone}`}
            className="grid h-[42px] w-[42px] place-items-center rounded-[14px] border border-rule text-accent xl:hidden group-data-[fit~=phone]/bar:grid"
          >
            <Phone size={18} weight="fill" aria-hidden="true" />
          </a>
          <a
            href="/contact"
            className="hidden items-center whitespace-nowrap sm:inline-flex rounded-full bg-accent px-[14px] py-[11px] text-[14px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] md:rounded-[14px] md:px-[22px] md:py-[13px] md:text-[15px]"
            style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
          >
            Get a quote
          </a>
          <button
            {...mm.button}
            aria-label={mm.open ? 'Close menu' : 'Open menu'}
            className={`grid h-[42px] w-[42px] place-items-center rounded-[14px] text-ink lg:hidden group-data-[fit~=menu]/bar:grid ${focusRing}`}
          >
            {mm.open ? <X size={20} weight="bold" aria-hidden="true" /> : <List size={20} weight="bold" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Phone menu: the same links, in the server HTML, shown when the menu button opens it. */}
      <div
        {...mm.panel}
        data-lenis-prevent=""
        className="shadow-brand-3 absolute inset-x-0 top-full max-h-[calc(100dvh-64px)] overflow-y-auto overscroll-contain md:max-h-[calc(100dvh-74px)] rounded-b-[22px] border-b border-rule bg-bg px-5 pb-[22px] pt-2 lg:hidden group-data-[fit~=menu]/bar:[&:not([hidden])]:block"
      >
        <ul>
          {nav.map((item, i) => (
            <li key={item.href + i}>
              <a
                href={item.href}
                aria-current={currentPath && item.href === currentPath ? 'page' : undefined}
                className={`block border-b border-rule px-1 py-[15px] font-heading text-[18px] font-extrabold tracking-[-0.02em] text-ink aria-[current=page]:text-accent ${focusRing}`}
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
          className="mt-[18px] flex w-full items-center justify-center gap-2.5 rounded-[14px] bg-accent px-5 py-3.5 font-heading text-[17px] font-bold text-accentFg"
          style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
        >
          <Phone size={18} weight="fill" aria-hidden="true" />
          Call <E p="brand.phone">{brand.phone}</E>
        </a>
      </div>
    </nav>
  );
}
