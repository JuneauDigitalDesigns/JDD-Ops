'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Cards, Rocket, RocketLaunch, CaretLeft, CaretRight, ArrowRight,
  ArrowUUpLeft, ArrowUUpRight, ArrowCounterClockwise, TextAa,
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
import { generatedPaletteName } from '@/lib/colorPresetEdits';
import { EditProvider } from '@/lib/editable';
import { TEMPLATES, templatesFor, templateIdFor, verticalOfTemplate, type TemplateId } from './vertical-templates';
import { VERTICALS } from '@/lib/verticals';
import { renderSection } from './compose-page';
import { pageNodes } from './page-nodes';
import { studioPreviewContent } from './studio-preview';
import PreviewFrame from './PreviewFrame';
import StickyCallBar from '@template/lib/StickyCallBar';
import LaunchDialog from './LaunchDialog';
import DeployDialog from './DeployDialog';
import type { ServicePicks } from '@/lib/copyRisks';

/** The Templates popover's width when the window has room for it. */
const TEMPLATES_WIDTH = 680;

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
  onApplyVerticalTemplate: (id: TemplateId) => void;
  onSetChrome: (categoryId: 'nav' | 'footer' | 'seo', name: string, skin?: SkinId) => void;
  /** The Colors drawer's pick: the whole palette as one undo step (lib/colorPresetEdits.ts). */
  onApplyColorPreset: (palette: PresetPalette) => void;
  /** The Colors drawer's "Use these colors": a palette made from the logo, with its name, as one undo step. */
  onApplyGeneratedPalette: (palette: PresetPalette, name: string) => void;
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
  const [launchOpen, setLaunchOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  // Templates popover. Rendered in a portal to document.body because PageStudio's root is
  // overflow-hidden, which would clip a popover anchored inside the toolbar. Transient — no
  // persisted state. Position is measured from the button on open and again on every resize,
  // clamped on screen by popoverPosition (it used to run off the right edge).
  const templatesBtnRef = useRef<HTMLButtonElement>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [templatesPos, setTemplatesPos] = useState<{ top: number; left: number; width: number } | null>(null);
  // Industry first, then its templates (Xander, 2026-11-28). Opens on the applied template's industry.
  const [templatesIndustry, setTemplatesIndustry] = useState<VerticalId>(vertical);
  const placeTemplates = useCallback(() => {
    const r = templatesBtnRef.current?.getBoundingClientRect();
    if (r) setTemplatesPos(popoverPosition(r, document.documentElement.clientWidth, TEMPLATES_WIDTH));
  }, []);
  const openTemplates = () => {
    placeTemplates();
    setTemplatesIndustry(verticalOfTemplate(templateIdFor(composition)) ?? vertical);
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
    // the console (./studio-preview.ts); the saved content keeps neither.
    () => studioPreviewContent(effective, composition),
    [effective, composition],
  );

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
            onOpenChange={setColorsOpen}
            presets={colorPresets}
            selectedId={colorSelected}
            currentPalette={previewContent.brand.palette}
            showCurrent
            brand={previewContent.brand}
            thumb={colorThumb}
            onPick={(p) => onApplyColorPreset(p.palette)}
            fromLogo={appliedTemplate ? { templateId: appliedTemplate, onApply: onApplyGeneratedPalette, savedName: generatedPaletteName(previewContent) } : undefined}
          />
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
            {/* The industries that have templates; the applied one's industry is open first. */}
            <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Industry">
              {VERTICALS.filter((v) => TEMPLATES.some((t) => t.vertical === v.id)).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setTemplatesIndustry(v.id)}
                  aria-pressed={v.id === templatesIndustry}
                  className={[
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                    v.id === templatesIndustry ? 'border-accent bg-accent text-[var(--accent-ink)]' : 'border-rule bg-surface/50 text-fg2 hover:border-accent/50',
                  ].join(' ')}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {templatesFor(templatesIndustry).map((tmpl) => ({ id: tmpl.id, tmpl })).map(({ id, tmpl }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => { onApplyVerticalTemplate(id); setTemplatesOpen(false); }}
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
