'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Cards, Rocket, RocketLaunch, CaretLeft, CaretRight, ArrowRight,
  ArrowUUpLeft, ArrowUUpRight, ArrowCounterClockwise, TextAa,
  Star, ShieldCheck, X,
} from '@phosphor-icons/react';
import { AnimatePresence } from 'framer-motion';
import type { SiteContent } from '@/data/site';
import type { VerticalId } from '@/lib/verticals';
import type { StudioReverts } from './page-order';
import { NEXT_LABEL } from '@/lib/buildSteps';
import type { CategoryEntry } from './categories';
import type { PageInstance, SiteComposition } from '@/lib/pages';
import { popoverPosition } from '@/lib/popoverPosition';
import { homeLegacyView } from '@/lib/pages';
import { defaultSkin, supportsSkin, type SkinId } from '@/lib/skins';
import { matchColorPreset, presetsForTemplate, type PresetPalette } from '@/data/palette-presets';
import ColorsDrawer from '@/components/colors/ColorsDrawer';
import FontsDrawer from '@/components/fonts/FontsDrawer';
import { pairingIdOf } from '@/lib/fonts';
import { useFromLogo } from '@/components/colors/FromLogo';
import { wornGenerated } from '@/lib/colorPresetEdits';
import { carryPalette, type GeneratedPick } from '@/lib/palette-gen/wear';
import { EditProvider } from '@/lib/editable';
import { TEMPLATES, templateIdFor, type TemplateId } from './vertical-templates';
import { renderSection } from './compose-page';
import { pageNodes } from './page-nodes';
import { studioPreviewContent } from './studio-preview';
import { fillImagePlaceholders } from '@/data/image-placeholders';
import { showsSampleContent } from '@/lib/sampleShowcase';
import PreviewFrame from './PreviewFrame';
import StickyCallBar from '@template/lib/StickyCallBar';
// The REAL customer review funnel that ships to every client repo. The template is the source of
// truth (jdd-ops/lib/site-review.js copies this exact file into each repo); importing it — never
// re-copying — means the Studio's "every site" preview can't drift from what actually ships.
// @template/* → ../template/src/* (see tsconfig; same pattern as StickyCallBar above).
import ReviewFunnel from '@template/app/review/ReviewFunnel';
import { hasReviewFunnel } from '@/lib/leadMode';
import LaunchDialog from './LaunchDialog';
import DeployDialog from './DeployDialog';
import type { ServicePicks } from '@/lib/copyRisks';

/** The Templates popover's width when the window has room for it. */
const TEMPLATES_WIDTH = 680;

// The funnel runs in the console's React realm (PreviewFrame only portals its DOM into the preview
// iframe), so its 4–5★ `window.location.href = googleReviewUrl` redirect would navigate the whole
// console. We preview it with no Google link — itself a real funnel state (a site without one set) —
// so the interactive preview stays safe: the happy path shows the plain thank-you, never a redirect.
const PREVIEW_GOOGLE_REVIEW_URL = '';

/**
 * PageStudio — the multi-page build surface. A template card over a live preview that snaps
 * horizontally between the site's pages. Arrows and trackpad scroll move one page at a time.
 * The page in view is the one inline editing applies to.
 *
 * INTERIM (until Phase E): Launch/Deploy bridge through the existing single-page export via
 * homeLegacyView — they ship the HOME page. Multi-page export replaces this.
 */
export default function PageStudio({
  stepNav, onNext,
  composition, effective, categories, vertical, slug,
  onApplyVerticalTemplate,
  onSetChrome,
  onApplyColorPreset,
  onApplyGeneratedPalette,
  onApplyFont,
  onResetEdits, setField,
  onUndo, onRedo, canUndo, canRedo,
  alreadyDeployed = false, onExported, brandName, reverts, briefFacts = '', servicePicks, siteFingerprint, previewSession,
}: {
  /** The facts the copy brief gave the copywriter, for the SEO check (copy-brief/brief-facts.ts). */
  briefFacts?: string;
  /** Passed to the export (lib/siteDrift.ts). */
  siteFingerprint?: string | null;
  /** Passed to the export on a trade mockup holding a lead (lib/mockups.ts). */
  previewSession?: string | null;
  /** The service names and tags the intake picked, for the SEO check (copyRisks.ts). */
  servicePicks?: ServicePicks;
  stepNav?: React.ReactNode;
  /** Moves on to Onboard. Never gated by anything done here: no export, deploy or save (Xander, 2026-11-27). */
  onNext?: () => void;
  composition: SiteComposition;
  effective: SiteContent;
  categories: CategoryEntry[];
  vertical: VerticalId;
  slug: string;
  /**
   * Apply a whole-site template. `carry` is the palette to keep (lib/palette-gen/wear.ts
   * carryPalette: the pick, worn on the new template); null puts the template's default on.
   */
  onApplyVerticalTemplate: (id: TemplateId, carry?: { palette: PresetPalette; generated: GeneratedPick | null } | null) => void;
  onSetChrome: (categoryId: 'nav' | 'footer' | 'seo', name: string, skin?: SkinId) => void;
  /** The Colors drawer's pick: the whole palette as one undo step (lib/colorPresetEdits.ts). */
  onApplyColorPreset: (palette: PresetPalette) => void;
  /** The Colors drawer's "Use these colors": a palette made from the logo, with its name, as one undo step. */
  onApplyGeneratedPalette: (palette: PresetPalette, name: string, source?: PresetPalette) => void;
  /** The Fonts drawer's pick: a pairing id (lib/fonts.ts), all six typography fields as one undo step. */
  onApplyFont: (id: string) => void;
  onResetEdits: () => void;
  setField: (path: string, value: unknown) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  alreadyDeployed?: boolean;
  /** Called after a successful export, so a first Launch turns into Re-export + Deploy in place. */
  onExported?: () => void;
  brandName?: string;
  reverts: StudioReverts;
}) {
  const [activeRoute, setActiveRoute] = useState('');
  // The Colors drawer (data/palette-presets.ts). Replaced the per-section hover editor, 2026-11-15.
  const [colorsOpen, setColorsOpen] = useState(false);
  // The Fonts drawer (lib/fonts.ts FONT_PAIRINGS): any font on any template (Xander, 2026-12-20).
  const [fontsOpen, setFontsOpen] = useState(false);
  const [launchOpen, setLaunchOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  // The read-only "Also on every site" panel: the fixed standalone pages (/review, /privacy) that
  // ship on every site at export and so never appear in the page switcher.
  const [presenceOpen, setPresenceOpen] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  // Templates popover. Rendered in a portal to document.body because PageStudio's root is
  // overflow-hidden, which would clip a popover anchored inside the toolbar. Transient — no
  // persisted state. Position is measured from the button on open and again on every resize,
  // clamped on screen by popoverPosition (it used to run off the right edge).
  const templatesBtnRef = useRef<HTMLButtonElement>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templatesPos, setTemplatesPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const placeTemplates = useCallback(() => {
    const r = templatesBtnRef.current?.getBoundingClientRect();
    if (r) setTemplatesPos(popoverPosition(r, document.documentElement.clientWidth, TEMPLATES_WIDTH));
  }, []);
  const openTemplates = () => {
    placeTemplates();
    setTemplatesOpen(true);
  };
  useEffect(() => {
    if (!templatesOpen) return;
    window.addEventListener('resize', placeTemplates);
    return () => window.removeEventListener('resize', placeTemplates);
  }, [templatesOpen, placeTemplates]);

  // Keep the active route valid as pages are added/removed.
  useEffect(() => {
    if (!composition.pages.some((p) => p.route === activeRoute)) setActiveRoute('');
  }, [composition.pages, activeRoute]);

  const activePage: PageInstance = composition.pages.find((p) => p.route === activeRoute) ?? composition.pages[0];
  const pageIndex = Math.max(0, composition.pages.findIndex((p) => p.route === activePage.route));
  // All available whole-site templates (one per built vertical). Surfacing all of them lets
  // any client apply any vertical's template for QA purposes without cycling through Intake.
  // Export writes content.nav from the composition's routes. Preview the same links here so
  // the studio nav matches the site that ships, rather than the intake's hash anchors.
  const previewContent = useMemo(
    // The routing the export writes (nav, servicePages, areaPages) and staged uploads shown through
    // the console (./studio-preview.ts); the saved content keeps neither. The photos the export
    // ships, too: the hero's stand-in, and no stock anywhere else (fillImagePlaceholders, the same
    // transform the export runs; until 2026-12-20 only the thumbnails ran it, so a frame could show
    // stock the export removes, or miss the hero stand-in it adds).
    () => studioPreviewContent(fillImagePlaceholders(effective, vertical, { sample: showsSampleContent(slug) }).content, composition),
    [effective, vertical, composition, slug],
  );
  // /review is Pro and above (2026-12-03): the export removes it from a website site, so the
  // Studio doesn't show it either.
  const reviewFunnel = hasReviewFunnel(previewContent._meta?.selectedPlan);

  const scrollToPage = (index: number) => {
    const track = trackRef.current;
    const child = track?.children[index] as HTMLElement | undefined;
    child?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };

  // Interim single-page export payload (home + chrome). Removed in Phase E.
  const legacy = useMemo(() => homeLegacyView(composition), [composition]);
  // The template this composition was built from — what the popover marks as applied. Not the
  // intake vertical: applying another vertical's template must show THAT one as chosen.
  const appliedTemplate = useMemo(() => templateIdFor(composition), [composition]);
  const exportEntries = useMemo(() => {
    const out: { categoryId: string; name: string; label?: string; skin?: string }[] = [];
    for (const id of [...legacy.order, 'seo']) {
      const name = legacy.selections[id];
      if (!name) continue;
      const variant = categories.find((c) => c.id === id)?.variants.find((v) => v.name === name);
      const skin = legacy.skins[id] ?? defaultSkin(name);
      out.push({ categoryId: id, name, label: variant?.label, skin: supportsSkin(name) ? skin : undefined });
    }
    return out;
  }, [legacy, categories]);

  /**
   * Each page's nodes as the export writes them (./page-nodes.tsx, shared with the lead's site
   * preview): a section is wrapped only for a saved palette override (sectionVars), a rhythm or the
   * scroll reveal, so an unwrapped nav pins to the page as on the live site. Separate from
   * composePage (used for the template thumbnails and all-pages preview).
   */
  const nodesByRoute = useMemo(
    () => new Map(composition.pages.map((page) => [page.route, pageNodes(page, composition.chrome, categories, previewContent)])),
    [composition.pages, composition.chrome, categories, previewContent],
  );

  // The Colors drawer: this template's presets, the one the palette matches (null = Current colors),
  // and the top of the page in view for the cards to render (nav + the first section).
  const colorPresets = useMemo(() => presetsForTemplate(appliedTemplate), [appliedTemplate]);
  const colorSelected = useMemo(
    () => matchColorPreset(appliedTemplate, previewContent.brand.palette)?.id ?? null,
    [appliedTemplate, previewContent.brand.palette],
  );
  const colorThumb = useMemo(() => {
    const refs = [composition.chrome.nav, ...activePage.sections.slice(0, 1)];
    return refs.map((ref, i) => <Fragment key={i}>{renderSection(ref, activePage, categories, previewContent)}</Fragment>);
  }, [composition.chrome.nav, activePage, categories, previewContent]);

  // The "From a logo" tab's saved history for this client (lib/palette-gen/store.ts), held here so it
  // outlives the drawer, and the palette made from the logo that the site wears now: by the site's own
  // mark, or by the saved pick once an export has stripped the mark (Xander, 2026-12-15).
  const fromLogo = useFromLogo({ slug, session: previewSession ?? null });
  const generatedNow = useMemo(
    () => wornGenerated(previewContent, fromLogo.pick ? { name: fromLogo.pick.name, source: fromLogo.pick.source } : null, appliedTemplate),
    [previewContent, fromLogo.pick, appliedTemplate],
  );

  return (
    <div className="flex h-full overflow-hidden bg-bgDeep">
      {/* ── Center: toolbar + template picker + live preview ────────────── */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar — step pills (Studio step) · page switcher · actions */}
        <div className="flex shrink-0 items-center gap-3 border-b border-rule bg-panel px-5 py-2.5">
          {stepNav && (
            <>
              {stepNav}
              <div className="mx-1 h-5 w-px shrink-0 bg-rule" aria-hidden />
            </>
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              disabled={pageIndex <= 0}
              onClick={() => scrollToPage(pageIndex - 1)}
              className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:opacity-30"
            >
              <CaretLeft size={16} weight="bold" />
            </button>
            <span className="min-w-[7rem] text-center text-sm font-medium text-fg">{activePage.label}</span>
            <button
              type="button"
              aria-label="Next page"
              disabled={pageIndex >= composition.pages.length - 1}
              onClick={() => scrollToPage(pageIndex + 1)}
              className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:opacity-30"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPresenceOpen(true)}
              title={reviewFunnel ? '/review and /privacy ship on every site automatically' : '/privacy ships on every site automatically'}
              className="btn btn-sm"
            >
              <Star size={15} weight="fill" className="text-amber-400" /> On every site
            </button>
            <button
              ref={templatesBtnRef}
              type="button"
              onClick={() => (templatesOpen ? setTemplatesOpen(false) : openTemplates())}
              className="btn btn-sm"
            >
              <Cards size={15} /> Templates
            </button>
            <div className="flex items-center">
              <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo" className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:opacity-30"><ArrowUUpLeft size={15} /></button>
              <button type="button" onClick={onRedo} disabled={!canRedo} title="Redo" className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:opacity-30"><ArrowUUpRight size={15} /></button>
            </div>
            <button type="button" onClick={onResetEdits} title="Reset text edits" className="flex items-center gap-0.5 rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg"><ArrowCounterClockwise size={13} /><TextAa size={15} /></button>
            <button
              type="button"
              onClick={() => setLaunchOpen(true)}
              className={alreadyDeployed ? 'btn btn-sm' : 'btn btn-sm btn-primary'}
            >
              <Rocket size={15} /> {alreadyDeployed ? 'Re-export' : 'Launch'}
            </button>
            {alreadyDeployed && (
              <button type="button" onClick={() => setDeployOpen(true)} className="btn btn-sm btn-primary"><RocketLaunch size={15} weight="fill" /> Deploy</button>
            )}
            {onNext && (
              <button type="button" onClick={onNext} className="btn btn-sm" data-build-next>
                {NEXT_LABEL} <ArrowRight size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* One page at a time. The track snaps horizontally; each page scrolls vertically. */}
          <div
            ref={trackRef}
            onScroll={() => {
              const track = trackRef.current;
              if (!track) return;
              const width = track.clientWidth || 1;
              const index = Math.round(track.scrollLeft / width);
              const page = composition.pages[index];
              if (page) setActiveRoute(page.route);
            }}
            className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
          >
            {composition.pages.map((page) => (
              <div key={page.route || 'home'} className="h-full w-full shrink-0 snap-start overflow-y-auto p-2">
                <div className="overflow-hidden rounded-xl border border-rule bg-bg shadow-panel">
                  <EditProvider setField={setField} overrides={previewContent.overrides}>
                    <PreviewFrame brand={previewContent.brand} mode="flow" className="w-full">
                      {(nodesByRoute.get(page.route) ?? []).map((n) => <Fragment key={n.key}>{n.node}</Fragment>)}
                      <StickyCallBar
                        phone={previewContent.brand.phone}
                        phoneHref={previewContent.brand.phoneHref}
                        // The props template/src/app/layout.tsx gives the shipped bar. A badge here took
                        // the bar's width at 375px and pushed the call button out of the preview.
                        assurance={null}
                        badge={null}
                      />
                    </PreviewFrame>
                  </EditProvider>
                </div>
              </div>
            ))}
          </div>
          <ColorsDrawer
            placement="absolute"
            zIndex={30}
            open={colorsOpen}
            onOpenChange={(o) => { setColorsOpen(o); if (o) setFontsOpen(false); }}
            presets={colorPresets}
            selectedId={colorSelected}
            currentPalette={previewContent.brand.palette}
            showCurrent
            brand={previewContent.brand}
            thumb={colorThumb}
            onPick={(p) => onApplyColorPreset(p.palette)}
            fromLogo={appliedTemplate ? {
              templateId: appliedTemplate,
              state: fromLogo,
              onApply: (palette, name, source, sourceTemplate) => {
                onApplyGeneratedPalette(palette, name, source);
                fromLogo.savePick(name, source, sourceTemplate);
              },
              savedName: generatedNow?.name ?? null,
            } : undefined}
          />
          {!colorsOpen && (
            <FontsDrawer
              zIndex={30}
              open={fontsOpen}
              onOpenChange={setFontsOpen}
              selectedId={pairingIdOf(previewContent.brand.typography)}
              brand={previewContent.brand}
              thumb={colorThumb}
              onPick={onApplyFont}
            />
          )}
        </div>
      </div>

      {/* Templates popover — portal to body so overflow-hidden ancestors can't clip it. */}
      {templatesOpen && templatesPos && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setTemplatesOpen(false)} />
          <div
            className="fixed z-[61] max-h-[calc(100vh-24px)] overflow-y-auto rounded-xl border border-rule bg-panel p-4 shadow-panel"
            style={{ top: templatesPos.top, left: templatesPos.left, width: templatesPos.width }}
          >
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-fg3">
              Templates
              <span className="normal-case tracking-normal text-fg3">· each applies to the whole site</span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-2">
              {/* Every template, for any industry (Xander, 2026-12-16): the client's own words fill each one. */}
              {TEMPLATES.map((tmpl) => ({ id: tmpl.id, tmpl })).map(({ id, tmpl }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    // The palette the operator picked stays on through a template switch (carryPalette).
                    onApplyVerticalTemplate(id, carryPalette({
                      current: previewContent.brand.palette,
                      fromTemplate: appliedTemplate,
                      toTemplate: id,
                      generated: generatedNow,
                    }));
                    setTemplatesOpen(false);
                  }}
                  aria-pressed={id === appliedTemplate}
                  className={[
                    'flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors',
                    id === appliedTemplate
                      ? 'border-accent/60 bg-surface hover:border-accent'
                      : 'border-rule bg-surface/50 hover:border-accent/50',
                  ].join(' ')}
                >
                  <span className={[
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg',
                    id === appliedTemplate ? 'bg-accent text-[var(--accent-ink)]' : 'bg-surface text-fg3',
                  ].join(' ')}>
                    <Cards size={20} weight="bold" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-fg">{tmpl.name}</span>
                    <span className="block text-xs text-fg3">
                      {id === appliedTemplate ? 'Applied · layout · colors · type' : 'Layout · colors · type'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>,
        document.body,
      )}

      {/* ── "Also on every site" — read-only presence of the fixed standalone pages ──────── */}
      {presenceOpen && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setPresenceOpen(false)}
        >
          <div
            className="flex max-h-[calc(100vh-32px)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-rule bg-panel shadow-floating"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-rule px-5 py-3">
              <h2 className="font-display text-base font-semibold text-fg">Also on every site</h2>
              <span className="rounded-full bg-surface px-2 py-0.5 text-2xs font-medium uppercase tracking-wide text-fg3">
                Always published · read-only
              </span>
              <button
                type="button"
                onClick={() => setPresenceOpen(false)}
                aria-label="Close"
                className="ml-auto rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg"
              >
                <X size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <p className="mb-5 max-w-2xl text-sm text-fg3">
                {reviewFunnel ? (
                  <>
                    These two pages ship automatically on every client site, on every export. They&rsquo;re
                    fixed standalone pages — not editable catalog pages — so they never appear in the page
                    switcher. The review funnel below is the real page, exactly as it ships.
                  </>
                ) : (
                  <>
                    This page ships automatically on every client site, on every export. The review funnel
                    at /review is Pro and above, so this site&rsquo;s plan doesn&rsquo;t publish it.
                  </>
                )}
              </p>
              <div className="grid gap-5 sm:grid-cols-2">
                {/* /review — the real, interactive funnel (links inert; ratings, form and stages live). */}
                {reviewFunnel && (
                <div className="overflow-hidden rounded-xl border border-rule">
                  <div className="h-[380px] overflow-hidden bg-bg">
                    <PreviewFrame brand={previewContent.brand} mode="fluid">
                      <ReviewFunnel
                        businessName={previewContent.brand?.name || brandName || 'Your business'}
                        googleReviewUrl={PREVIEW_GOOGLE_REVIEW_URL}
                      />
                    </PreviewFrame>
                  </div>
                  <div className="flex items-center gap-2.5 border-t border-rule bg-panel px-3 py-2.5">
                    <Star size={16} weight="fill" className="shrink-0 text-amber-400" />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">Leave a review</span>
                      <span className="block text-2xs text-fg3">4–5★ → Google · 1–3★ → private feedback to the portal</span>
                    </div>
                    <span className="shrink-0 text-2xs text-fg3">/review</span>
                  </div>
                </div>
                )}

                {/* /privacy — the lighter touch: a note (its live render needs per-client env flags). */}
                <div className="overflow-hidden rounded-xl border border-rule">
                  <div className="flex h-[380px] flex-col items-center justify-center gap-3 bg-bg px-6 text-center">
                    <ShieldCheck size={40} weight="duotone" className="text-fg3" />
                    <p className="max-w-xs text-sm text-fg3">
                      The privacy policy every site publishes (Terms of Service 7.2). Its wording is
                      fixed and approved; which sections show follows the client&rsquo;s plan and env.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 border-t border-rule bg-panel px-3 py-2.5">
                    <ShieldCheck size={16} weight="fill" className="shrink-0 text-fg3" />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-fg">Privacy policy</span>
                      <span className="block text-2xs text-fg3">Published on every site, linked from the footer</span>
                    </div>
                    <span className="shrink-0 text-2xs text-fg3">/privacy</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ── Launch / Deploy (interim: home page via legacy bridge) ──────── */}
      <AnimatePresence>
        {launchOpen && (
          <LaunchDialog
            categories={categories}
            selections={legacy.selections}
            skins={legacy.skins}
            order={legacy.order}
            composition={composition}
            vertical={vertical}
            effective={effective}
            lockedSlug={slug}
            onClose={() => setLaunchOpen(false)}
            onExported={onExported}
            hasRepo={alreadyDeployed}
            // Offered after any successful export: the repo exists by then, even on a first Launch.
            onDeploy={() => { setLaunchOpen(false); setDeployOpen(true); }}
            briefFacts={briefFacts}
            siteFingerprint={siteFingerprint}
            previewSession={previewSession}
            servicePicks={servicePicks}
          />
        )}
      </AnimatePresence>

      {deployOpen && (
        <DeployDialog
          slug={slug}
          brandName={brandName ?? effective.brand?.name ?? slug}
          selections={legacy.selections}
          skins={legacy.skins}
          order={legacy.order}
          composition={composition}
          effective={effective}
          exportEntries={exportEntries}
          vertical={vertical}
          reverts={reverts}
          briefFacts={briefFacts}
          siteFingerprint={siteFingerprint}
          previewSession={previewSession}
          servicePicks={servicePicks}
          onClose={() => setDeployOpen(false)}
        />
      )}
    </div>
  );
}
