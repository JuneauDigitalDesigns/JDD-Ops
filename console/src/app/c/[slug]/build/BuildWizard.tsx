'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ArrowUUpLeft, ArrowUUpRight } from '@phosphor-icons/react';
import { arrayMove } from '@dnd-kit/sortable';
import type { SiteContent } from '@/data/site';
import { VERTICALS, presetFor, type VerticalId } from '@/lib/verticals';
import { effectiveContent } from '@/lib/effectiveContent';
import { studioSeedPalette, withColorPreset, withGeneratedPalette } from '@/lib/colorPresetEdits';
import type { GeneratedPick } from '@/lib/palette-gen/wear';
import type { PresetPalette } from '@/data/palette-presets';
import { stepVariants, stepTransition } from '@/lib/step-motion';
import { defaultSkin, isValidSkin, type SkinId } from '@/lib/skins';
import type { CopyBrief } from '@jdd/schema';
import { emptyCopyBrief, normalizeVerdicts } from '@/lib/copy-brief/mutations';
import { studioBriefFacts } from '@/lib/copy-brief/brief-facts';
import { intakeServicePicks } from '@/lib/copyRisks';
import { DEFAULT_MODEL_ID } from '@/lib/model-pricing';
import {
  reconcileOrder,
  enforcePins,
  type Selections,
  type SkinSelections,
  type StudioReverts,
} from './page-order';
import { buildCategories } from './categories';
import { fillImagePlaceholders } from '@/data/image-placeholders';
import { showsSampleContent } from '@/lib/sampleShowcase';
import { photoPlaces } from '@/lib/photo-places';
import PageStudio from './PageStudio';
import { defaultCompositionFor } from './page-templates';
import { applyTemplate, applyVerticalTemplate, areaPageRoutes, servicePageSlugs, syncAreaPages, syncServicePages, templateLook, typographyAfterTemplate, type TemplateId } from './vertical-templates';
import { typographyFor } from '@/lib/fonts';
import { chosenServicePages } from './service-page-sync';
import { chosenAreaPages, chosenSpokePages, keptSpokes, type ApprovedSpoke } from './area-page-sync';
import { studioPreviewContent } from './studio-preview';
import { compositionFromBundle, ensureSectionIds, type SiteComposition } from '@/lib/pages';
import IntakeStep, { type IntakeStageId } from '@/components/wizard/IntakeStep';
import { landingStepId } from '@/lib/intake-steps';
import { createAutosaver, combineStatus, postJson, type Autosaver, type SaveStatus, type Send } from '@/lib/autosave';
import type { ReviewDraft } from '@/lib/review-draft';
import NavSlot from '@/components/NavSlot';
import OnboardTool from '@/components/client/OnboardTool';
import { useClient } from '@/components/client/ClientProvider';
import {
  BUILD_STEPS, INTAKE_STEP, STUDIO_STEP, ONBOARD_STEP, PROMOTE_STEP, asksForOnboard, asksForPromote, promoteHref, phaseFrom, onboardHref, siteStepHref, phaseHref, buildPills,
  ONBOARD_ALWAYS_OPEN, onboardNotice,
  type BuildStepId, type SiteStepId,
} from '@/lib/buildSteps';
import { useHistory, type ContentSnapshot } from '@/lib/useContentHistory';
import type { StudioReadBack } from '@/lib/studio-readback';
import { startingBundle, draftBaseOf, DRAFT_CONFLICT_TEXT } from '@/lib/wizardBundle';
import { bundleFitsBuild, provisioningRefusal, verticalOfMockupSlug } from '@/lib/mockups';
import MockupLeadPick from '@/components/close/MockupLeadPick';
import CloseWizard, { type MockupClose } from '@/components/close/CloseWizard';
import { SITE_BUILD } from '@/lib/site-build-copy';
import type { OperatorOrder, CloseStep } from '@jdd/schema';
import type { A2pEnums } from '@/lib/a2pChain';
import { draftLagsSite, draftOnRepoBaseline, hidingLayers, reloadedLayers, siteFingerprint } from '@/lib/siteDrift';
import { diskStart } from '@/lib/repoSiteDrift';
import SiteDriftBanner from './SiteDriftBanner';
import { useHydrationGate } from '@/lib/hydrationGate';

const DEFAULT_VERTICAL: VerticalId = VERTICALS[0].id;
const bundleKey = (slug: string) => `jdd-wizard:${slug}`;

// Three steps: Intake, Studio, Onboard (lib/buildSteps.ts). Build and Finalize were merged into
// one Studio — composing the page and editing it are the same activity, and the old split meant
// assembling blind then discovering the result. "Client" later went the same way for the same
// reason: the client is chosen once at the root picker and pinned in the shell above, so asking
// again here was a step that only restated something already decided. Onboard, the provisioning
// runbook, was its own tool at /c/{slug}/onboard until 2026-11-18.

/**
 * The full per-client wizard bundle persisted under jdd-wizard:{slug}.
 *
 * The four intake-input fields below were local component state until they kept getting
 * thrown away: the step tree unmounts on navigation (AnimatePresence keys on `step`), so
 * anything typed into the intake vanished the moment you looked at the Studio. The output
 * of generation persisted while the input that produced it did not, which made "tweak the
 * brief and re-run" impossible.
 */
type WizardBundle = {
  vertical: VerticalId;
  imported: SiteContent | null;
  generated: Partial<SiteContent> | null;
  edits: Record<string, unknown>;
  selections: Selections;
  skins: SkinSelections;
  order: string[];
  /**
   * The Intake's position — one step id from lib/intake-steps.ts.
   *
   * A plain string, not a union, because a bundle saved before the Intake was flattened holds
   * one of the old sub-stage names ('brief' | 'prompt' | 'review'). IntakeStep migrates it on
   * mount via migrateStepId; this layer deliberately doesn't know the step registry, so the
   * sequence lives in exactly one file.
   */
  intakeStage: IntakeStageId;
  /** Everything the Brief stage's eleven blocks read and write — including which sections
   *  are ticked for generation (brief.tickedSections), which used to be its own field here. */
  brief: CopyBrief;
  /** The model picked on the Prompt stage's run controls. */
  copyModel: string;
  /** The multi-page composition (chrome + pages). Lifted from legacy selections/order for
   *  bundles that predate it. */
  siteComposition: SiteComposition;
  /** Epoch ms of this save, so the newer of this browser's copy and the server draft opens. */
  savedAt?: number;
  /** A review being typed on the intake's Reviews step, not yet complete enough to be a review
   *  (autosave, 2026-11-10). Kept here so it survives a step change, a reload and a closed tab. */
  reviewDraft?: ReviewDraft | null;
  /**
   * The fingerprint of the clients/{slug}/site.ts this draft last agreed with (lib/siteDrift.ts):
   * set when the draft starts, reloads the file, or keeps itself on purpose. A draft whose value is
   * not today's file shows the "site file changed" banner, and the export refuses it. Drafts saved
   * before this field are judged by their `imported` content instead.
   */
  siteFingerprint?: string | null;
  /**
   * On a trade mockup, the preview session this draft belongs to (lib/mockups.ts): null at rest.
   * A draft from another session is never opened, and the server refuses to save it, so one
   * lead's work can't come back on another lead's site build.
   */
  previewSession?: string | null;
};

/** What a mockup's build page reads for its close (app/c/[slug]/build/page.tsx). */
export interface MockupCloseData {
  lead: { id: string; name: string; businessName: string; phone: string; email: string; planInterest: 'website' | 'starter' | 'growth' | 'enterprise' | null; trade: string | null; address?: string };
  order: OperatorOrder | null;
  formSeed: OperatorOrder | null;
  verticals: { id: string; label: string }[];
  a2pEnums: A2pEnums | null;
  /** Where Onboard opens: the close's first unfinished step, kept to Order, Terms and Payment. */
  onboardStep: CloseStep;
  /** Where Promote opens: Setup until the client is created, then SMS or Done. */
  promoteStep: CloseStep;
  /** Promote opens once Onboard has saved an order (P5). */
  promoteEnabled: boolean;
  close: Omit<MockupClose, 'half'>;
}

/**
 * The vertical implied by the client's stated industry, when we can tell.
 *
 * The pick is not cosmetic: it chooses the preset baseline AND the copywriter's system
 * prompt, so getting it from the client rather than from an operator's guess is the whole
 * point of asking them.
 *
 * This sat here inert for a while: @jdd/schema declared `industry` with the comment "console
 * maps this to a copywriter VerticalId" but `mapBrandIntakeToIntake` never emitted the value,
 * so the client's answer was gone before the console saw it. Live as of schema v1.16.0.
 *
 * Still falls back to the manual pick whenever nothing matches — "other" is a real answer a
 * client can give, and an unrecognised industry must not silently pick a wrong vertical.
 */
function verticalFromIntake(seed: SiteContent | null): VerticalId | null {
  const industry = (seed?._meta as { industry?: string } | undefined)?.industry?.trim().toLowerCase();
  if (!industry) return null;
  const hit = VERTICALS.find(
    (v) => v.id === industry || v.label.toLowerCase() === industry,
  );
  return hit?.id ?? null;
}

/** Read a client's saved bundle. Partial because older ones predate the intake-input fields. */
function readBundle(slug: string): Partial<WizardBundle> | null {
  try {
    const raw = window.localStorage.getItem(bundleKey(slug));
    return raw ? (JSON.parse(raw) as Partial<WizardBundle>) : null;
  } catch {
    return null; // malformed or unavailable storage
  }
}

function freshBundle(seed: SiteContent | null): WizardBundle {
  const vertical = verticalFromIntake(seed) ?? DEFAULT_VERTICAL;
  const tmpl = applyVerticalTemplate(vertical);
  const preset = presetFor(vertical);
  return {
    vertical,
    imported: seed,
    generated: null,
    // When a vertical template seeds the site, the template owns the palette + type: seed those
    // as edits so the whole site renders the template's colors from the first paint.
    // The palette is the template default, or the template's preset the site already carries (a
    // lead's pick from the sales preview: lib/colorPresetEdits.ts studioSeedPalette).
    edits: tmpl ? { 'brand.palette': studioSeedPalette(vertical, seed), 'brand.typography': preset.brand.typography } : {},
    selections: {},
    skins: {},
    order: [],
    // 'business' is step 1 (lib/intake-steps.ts). migrateStepId maps the legacy
    // 'brief' here too, so either value is safe; this is the canonical new one.
    intakeStage: 'business',
    brief: normalizeVerdicts((seed?._meta.copyBrief as CopyBrief | undefined) ?? emptyCopyBrief()),
    copyModel: DEFAULT_MODEL_ID,
    // Seed from the vertical's whole-site template when one exists; else the generic 4-page site.
    siteComposition: tmpl ?? defaultCompositionFor(),
  };
}

/**
 * The Build side as a 2-step, full-screen wizard: review the structured intake (vertical +
 * generate copy + edit) → compose the site.
 *
 * ALL wizard state (content + builder) lives here and is persisted PER CLIENT under
 * jdd-wizard:{slug}, so each client keeps its own copy and a client opened for the first
 * time starts from `seed` (its site.ts, read on the server) or the default vertical preset.
 *
 * `slug` is a prop, not state: it comes from the route, so the only way it changes is a
 * navigation that remounts this component with a fresh bundle.
 */
export default function BuildWizard({
  slug,
  seed,
  manifest,
  composition,
  draftBundle: serverDraft,
  hasRepo = false,
  exportedContent = null,
  exportedAt = null,
  agreedSiteFp = null,
  isMockup = false,
  previewSession = null,
  mockupClose = null,
}: {
  slug: string;
  seed: SiteContent | null;
  /**
   * The FULL multi-page composition, read from the repo's `.studio/composition.json` — the
   * manifest the exporter wrote. Preferred over `composition` below whenever present, because
   * it is what was actually exported rather than an inference about it.
   */
  manifest: SiteComposition | null;
  /**
   * The page composition recovered by parsing home's `page.tsx`. A lossy fallback for repos
   * exported before the manifest existed: it carries the legacy single-page shape, so a
   * multi-page site read through it comes back as one page. Never preferred over `manifest`.
   */
  composition: StudioReadBack | null;
  /** Server-side draft saved by the last session. Survives cache clears and mid-generation refreshes. */
  draftBundle: Record<string, unknown> | null;
  /**
   * clients/{slug}/repo exists. A client provisioned by onboard.js has a live repo the console
   * never exported (no manifest, a page.tsx that doesn't parse), and it still needs Re-export
   * and Deploy rather than a first-time Launch.
   */
  hasRepo?: boolean;
  /**
   * What the console last exported (the repo's console-written site.ts), or null. For an
   * exported client this is the content baseline, not the intake: see readExportedContent.
   */
  exportedContent?: SiteContent | null;
  /** Epoch ms the repo was last written (its manifest, else home's page.tsx), or null. A draft
   *  saved after this is newer work and opens instead of the repo: see startingBundle. */
  exportedAt?: number | null;
  /** The site.ts fingerprint the last export agreed with (lib/agreedSite.ts), or null. */
  agreedSiteFp?: string | null;
  /** This folder is a trade mockup (lib/mockups.ts). */
  isMockup?: boolean;
  /** The mockup's current preview session: the lead it holds. Null at rest and on every client. */
  previewSession?: string | null;
  /**
   * A trade mockup holding a lead: its close (Site Build and Promote, approved 2026-11-27). Onboard
   * is the close wizard's Order, Terms and Payment, Promote its Setup, SMS and Done. Null at rest,
   * where both stay shut, and on every client, whose Onboard is the onboard.js runbook.
   */
  mockupClose?: MockupCloseData | null;
}) {
  const reduce = useReducedMotion();

  /** This client has an exported site on disk, by either record. Drives the opening step and
   *  whether the Studio's primary action is Deploy rather than Launch. */
  const exported = Boolean(manifest || composition);
  /**
   * The repo is on disk, so the Studio offers Re-export + Deploy instead of Launch. State, not a
   * prop: a first Launch creates the repo, and Deploy has to be reachable without a reload.
   */
  const [repoOnDisk, setRepoOnDisk] = useState(hasRepo || exported);

  // ── Wizard position ────────────────────────────────────────────────────────
  // A client that has already been exported opens on STUDIO, not Intake. Intake is a
  // first-pass screen — "where does the content come from, and what's still missing" — and
  // for a site that already shipped the answer is "the repo". You came here to change the
  // page, so start on the page. (The rail is forward-only, so landing on Intake would also
  // mean an extra click every single time.)
  //
  // Onboard is the one step held in the URL (?step=onboard), so a link, a reload and the
  // browser's Back button land on it. Intake or Studio stays state: `siteIndex` is where Build
  // is, or was before Onboard, and coming back from Onboard returns there.
  const [siteIndex, setSiteIndex] = useState(exported ? STUDIO_STEP : INTAKE_STEP);
  const { tools } = useClient();
  const pathname = usePathname() ?? `/c/${slug}/build`;
  const searchParams = useSearchParams();
  // Onboard always opens, from its pill and from the Studio's Next (lib/buildSteps.ts
  // ONBOARD_ALWAYS_OPEN). On a client it is the onboard.js runbook, with what the runbook will
  // refuse said inside the step (a client promoted before payment, P22). On a trade mockup it is
  // the close, or at rest the lead the close is for (MockupLeadPick).
  const onboardGate = ONBOARD_ALWAYS_OPEN;
  const onboardMessage = onboardNotice({ isMockup, refusal: provisioningRefusal(seed), tool: tools.onboard });
  // Promote's toast on the new client's build page (P10): its facts ride in the query, once.
  const promotedTrade = searchParams.get('promoted');
  const [promotedToast, setPromotedToast] = useState<string | null>(() =>
    promotedTrade ? SITE_BUILD.promotedToast(promotedTrade, searchParams.get('changed') ?? '') : null,
  );
  useEffect(() => {
    if (!promotedToast) return;
    const t = window.setTimeout(() => setPromotedToast(null), 12_000);
    return () => window.clearTimeout(t);
  }, [promotedToast]);
  const promoteGate = isMockup ? { enabled: Boolean(mockupClose?.promoteEnabled), reason: SITE_BUILD.promoteShut } : null;
  const onOnboard = onboardGate.enabled && asksForOnboard(searchParams);
  const onPromote = Boolean(promoteGate?.enabled) && asksForPromote(searchParams);
  const stepIndex = onPromote ? PROMOTE_STEP : onOnboard ? ONBOARD_STEP : siteIndex;
  const step: BuildStepId = BUILD_STEPS[stepIndex].id;
  const siteStep = BUILD_STEPS[siteIndex].id as SiteStepId;
  // Slide direction follows the step, wherever the change came from (a pill, a link, Back).
  const [dir, setDir] = useState(1);
  const [shownIndex, setShownIndex] = useState(stepIndex);
  if (shownIndex !== stepIndex) {
    setShownIndex(stepIndex);
    setDir(stepIndex > shownIndex ? 1 : -1);
  }

  // ── Content layer ───────────────────────────────────────────────────────────
  const [vertical, setVertical] = useState<VerticalId>(DEFAULT_VERTICAL);
  const [imported, setImported] = useState<SiteContent | null>(null);
  const [generated, setGenerated] = useState<Partial<SiteContent> | null>(null);
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  /** The site.ts this draft last agreed with; see WizardBundle.siteFingerprint. */
  const [siteFp, setSiteFp] = useState<string | null>(null);
  /** The lagging draft is the repo's content: the banner words it for that case (lib/siteDrift.ts). */
  const [driftOnRepo, setDriftOnRepo] = useState(false);
  /** Today's site.ts, as the server read it for this page. */
  const currentSiteFp = useMemo(() => (seed ? siteFingerprint(seed) : null), [seed]);

  // ── Intake inputs ─────────────────────────────────────────────────────────
  // The Brief's eleven blocks (lib/copy-brief) now own everything that used to live here as
  // separate details/scanUrl/source/genSections fields — they were lifted into the bundle in
  // the first place because the step tree unmounts on navigation, and `brief` inherits that
  // same reasoning: it has to survive the Intake step's own sub-stage navigation too.
  const [intakeStage, setIntakeStage] = useState<IntakeStageId>('business');
  const [brief, setBrief] = useState<CopyBrief>(emptyCopyBrief);
  const [copyModel, setCopyModel] = useState<string>(DEFAULT_MODEL_ID);
  const [reviewDraft, setReviewDraft] = useState<ReviewDraft | null>(null);

  // ── Builder layer ─────────────────────────────────────────────────────────
  const [selections, setSelections] = useState<Selections>({});
  const [skins, setSkins] = useState<SkinSelections>({});
  const [order, setOrder] = useState<string[]>([]);
  // The multi-page composition drives the new PageStudio. selections/skins/order are kept as the
  // legacy layer the deploy-diff reverts still write to and the history/persist still track.
  const [siteComposition, setSiteComposition] = useState<SiteComposition>(defaultCompositionFor());
  // A one-shot position request from select(…, atIndex), consumed by the reconcile effect.
  // A ref rather than state: it must not itself trigger a render, and it is always read in
  // the same tick the selection it describes is reconciled.
  const pendingInsert = useRef<{ id: string; at: number } | null>(null);
  // The wizard's two server writes (the draft bundle, and the brief into site.ts), each
  // debounced, retried and reporting a status (lib/autosave.ts). One saver per client; a slug
  // change remounts this component (see the hydration effect).
  const draftSaver = useRef<Autosaver<{ slug: string; bundle: WizardBundle }> | null>(null);
  const briefSaver = useRef<Autosaver<{ slug: string; brief: CopyBrief }> | null>(null);
  const [draftStatus, setDraftStatus] = useState<SaveStatus>({ state: 'idle', failures: 0 });
  const [briefStatus, setBriefStatus] = useState<SaveStatus>({ state: 'idle', failures: 0 });
  const [localSaveError, setLocalSaveError] = useState<string | null>(null);
  /**
   * The `savedAt` of the server draft this tab last saw: the one it loaded, then each of its own
   * saves. Sent with every save; the server refuses one whose draft on disk is newer, so a tab left
   * open can't save old state over newer work (lib/wizardBundle.ts staleDraftSave).
   */
  const draftBase = useRef<number | null>(draftBaseOf(serverDraft as { savedAt?: number } | null));
  /** The server refused a save: the draft changed elsewhere. This tab stops saving until it reloads. */
  const [draftConflict, setDraftConflict] = useState(false);
  const conflictRef = useRef(false);
  useEffect(() => {
    const sendDraft: Send<{ slug: string; bundle: WizardBundle }> = async (value, { keepalive }) => {
      const body = JSON.stringify({ ...value, baseSavedAt: draftBase.current });
      const r = await fetch('/api/build/save-draft', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: keepalive && body.length < 60_000,
      });
      if (r.status === 409) {
        conflictRef.current = true;
        setDraftConflict(true);
        // This browser's copy is the stale one; left in place, it would open again on reload.
        try { window.localStorage.removeItem(bundleKey(value.slug)); } catch { /* storage blocked */ }
        throw new Error(DRAFT_CONFLICT_TEXT.message);
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      if (typeof value.bundle.savedAt === 'number') draftBase.current = value.bundle.savedAt;
    };
    const d = createAutosaver<{ slug: string; bundle: WizardBundle }>(sendDraft);
    const b = createAutosaver<{ slug: string; brief: CopyBrief }>(postJson('/api/build/save-brief'));
    draftSaver.current = d;
    briefSaver.current = b;
    const offD = d.subscribe(setDraftStatus);
    const offB = b.subscribe(setBriefStatus);
    return () => {
      // Send what's queued before letting go (a client switch remounts this component).
      void d.flush();
      void b.flush();
      offD(); offB();
      d.dispose(); b.dispose();
    };
  }, [slug]);
  useEffect(() => {
    if (draftConflict) draftSaver.current?.dispose();
  }, [draftConflict]);
  const saveStatus = useMemo<SaveStatus>(() => {
    const s = combineStatus(draftStatus, briefStatus);
    return localSaveError && s.state !== 'error' ? { state: 'error', error: localSaveError, failures: 1 } : s;
  }, [draftStatus, briefStatus, localSaveError]);
  const retrySave = useCallback(() => {
    draftSaver.current?.retry();
    briefSaver.current?.retry();
  }, []);
  /**
   * False until this render is SHOWING the bundle the hydration effect applied for this slug.
   * Guards every effect below that saves or reshapes state: effects run in declaration order,
   * so on the very first commit they fire BEFORE hydration with this render's empty initial
   * state — and would write that emptiness over a real saved bundle.
   *
   * State, not a ref (2026-11-11). The ref flipped to true as soon as hydration ran, a render
   * before the applied bundle existed, so Strict Mode's re-run of the first render's effects
   * saved the empty initial state and hydration then read it back as this client's work. See
   * lib/hydrationGate.ts.
   */
  const [hydrated, markHydrated] = useHydrationGate(slug);

  // Effective = vertical preset ← imported ← generated ← user edits (top). Sample reviews and
  // placeholder canonicals are stripped there, so the preview shows what the export ships.
  // A demo site (the HVAC trade mockup, the e2e test sites) keeps stock photos and sample jobs
  // wherever nothing was given (lib/sampleShowcase.ts); the export asks the same question.
  const sample = showsSampleContent(slug);
  const effective = useMemo(
    () => effectiveContent(vertical, imported, generated, edits, { sample }),
    [vertical, imported, generated, edits],
  );
  // What the copy brief told the copywriter is fact (the operator's promotion among it), so the
  // SEO check in the Export and Deploy dialogs, and the export itself, count it as the client's.
  const briefFacts = useMemo(
    () => studioBriefFacts({ vertical, effective, imported, edits, brief }),
    [vertical, effective, imported, edits, brief],
  );
  // The service names and tags the intake picked are the client's, not the preset's sample copy,
  // though they match it (picked from the industry's menu). The same check skips them (copyRisks.ts).
  const servicePicks = useMemo(() => intakeServicePicks(imported, edits), [imported, edits]);
  // Fill an empty hero with per-vertical topical stock, the one place stock may go (Xander,
  // 2026-12-20, "Hero only, labelled"). The export route runs the same transform on the server, so
  // what's previewed here is what ships.
  //
  // The routing the export writes (`nav`, `servicePages`, `areaPages`) and staged uploads, from
  // the one function PageStudio uses too (./studio-preview.ts). These categories draw every
  // catalog section, the nav included, so without `nav` here the Studio's nav showed the intake's
  // four links and never "Areas", although the export writes it (2026-11-19, _e2e_test_starter).
  const previewContent = useMemo(
    () => studioPreviewContent(fillImagePlaceholders(effective, vertical, { sample }).content, siteComposition),
    [effective, vertical, siteComposition],
  );
  const categories = useMemo(() => buildCategories(previewContent), [previewContent]);

  // The non-home pages the Intake copy review groups by (decision 49). Derived from the live
  // composition so a client with four service pages gets four groups and one with nine gets nine;
  // the review surface and its gate read exactly the pages the operator has actually composed.
  // Intake › Photos lists the places this composition shows a photo (lib/photo-places.ts).
  const intakePhotoPlaces = useMemo(() => photoPlaces(siteComposition), [siteComposition]);
  const intakePages = useMemo(
    () => siteComposition.pages
      .filter((p) => p.route !== '')
      .map((p) => ({ route: p.route, label: p.label, pageType: p.pageType })),
    [siteComposition],
  );

  // Reconcile body order whenever selections change.
  //
  // Order is DERIVED: select() writes `selections`, then this recomputes `order` via
  // reconcileOrder(), which drops new categories at their canonical slot. A caller asking
  // for a specific position (the between-sections "+") therefore can't set it directly —
  // it parks the request here and we apply it after reconcile has run.
  useEffect(() => {
    // Read and clear the request HERE, not inside the updater below. A setState updater
    // must be pure: StrictMode invokes it twice in dev and keeps the second result, so
    // clearing the ref inside it made the second pass see null and silently fall back to
    // canonical placement — the position was dropped every time.
    const p = pendingInsert.current;
    pendingInsert.current = null;
    setOrder((prev) => {
      const next = reconcileOrder(prev, selections);
      // Only reposition a genuinely NEW section. Re-picking a variant for a section already
      // on the page must not silently relocate it.
      if (!p || prev.includes(p.id) || !next.includes(p.id)) return next;
      const from = next.indexOf(p.id);
      const to = Math.max(0, Math.min(p.at, next.length - 1));
      // enforcePins keeps nav first / footer last, so an insert aimed past either resolves.
      return enforcePins(arrayMove(next, from, to));
    });
  }, [selections]);

  // Service pages follow the gate (service-page-spec.md §1): a service gets a page once its facts
  // earn one, and loses it when they no longer do. syncServicePages keeps an existing page as it
  // is (section ids, styles, renames) and is a no-op for a vertical without a service page yet.
  // Compared by route so the effect settles after one update. Never before hydration, or the
  // empty first render would strip a saved composition's pages.
  useEffect(() => {
    if (!hydrated) return;
    const next = syncServicePages(siteComposition, chosenServicePages(effective, siteComposition));
    if (servicePageSlugs(next).join('|') !== servicePageSlugs(siteComposition).join('|')) setSiteComposition(next);
  }, [hydrated, effective, siteComposition]);

  // The spokes Xander approved in Search (Phase 3, /manage › Search), from this client's
  // approved-spokes.json. Null until loaded, and it STAYS null if the load fails: the town-page
  // sync below removes every spoke not in the list, so syncing against [] before (or instead of)
  // the real list would strip the client's live spokes and the next export would redirect them.
  const [approvedSpokes, setApprovedSpokes] = useState<ApprovedSpoke[] | null>(null);
  useEffect(() => {
    let live = true;
    setApprovedSpokes(null);
    fetch(`/api/manage/search-console/approved?slug=${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<{ approved?: ApprovedSpoke[] }>) : null))
      .then((j) => {
        if (live && j && Array.isArray(j.approved)) setApprovedSpokes(j.approved);
      })
      .catch(() => {
        /* keep null: the composition stays as it is */
      });
    return () => {
      live = false;
    };
  }, [slug]);

  // Town pages and spokes follow the same way (local SEO L6, Xander 2026-11-12): the schema's gate
  // decides, syncAreaPages adds and removes, and it is a no-op until a vertical has town pages.
  // A spoke needs an approval as well as its facts. Until the approved list is known (loading, or a
  // failed load), the spokes the composition has are kept as they are (keptSpokes) and town pages
  // still follow their facts. This used to wait for the list: on _e2e_test_starter the list never
  // loaded, so three towns that earned a page never got one, with nothing on screen to say why.
  // A town that stops qualifying loses its page (and its spokes) here; the next export redirects
  // its URL to the closest page that still exists (lib/redirects.ts).
  useEffect(() => {
    if (!hydrated) return;
    const spokes = approvedSpokes === null ? keptSpokes(siteComposition) : chosenSpokePages(effective, approvedSpokes);
    const next = syncAreaPages(siteComposition, chosenAreaPages(effective), spokes);
    if (areaPageRoutes(next).join('|') !== areaPageRoutes(siteComposition).join('|')) setSiteComposition(next);
  }, [hydrated, approvedSpokes, effective, siteComposition]);

  // Persist the per-client bundle on any change — but never before hydration has run, or
  // the first commit's empty state would clobber what's in storage. See `hydrated`.
  useEffect(() => {
    if (!hydrated) return;
    // The draft changed elsewhere (a refused save): writing either copy now would put this tab's
    // older state back. The banner asks for a reload.
    if (conflictRef.current) return;
    const bundle: WizardBundle = {
      vertical, imported, generated, edits, selections, skins, order,
      intakeStage, brief, copyModel, siteComposition, reviewDraft, siteFingerprint: siteFp,
      ...(isMockup ? { previewSession } : {}),
      savedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(bundleKey(slug), JSON.stringify(bundle));
      setLocalSaveError(null);
    } catch (e) {
      // Storage full or blocked: shown, not swallowed. The server copy below still saves.
      setLocalSaveError(e instanceof Error ? e.message : 'Browser storage unavailable');
    }
    // Also save to the server (debounced, retried, status shown) so the draft survives cache
    // clears and mid-generation refreshes. It was fire-and-forget until the autosave change
    // (2026-11-10): a failed save left nothing to see.
    draftSaver.current?.schedule({ slug, bundle });
  }, [
    hydrated, slug, vertical, imported, generated, edits, selections, skins, order,
    intakeStage, brief, copyModel, siteComposition, reviewDraft, siteFp,
  ]);

  // Persist the brief durably to clients/{slug}/site.ts (_meta.copyBrief) — separate from the
  // draft save above, which writes .draft.json and gets deleted on a successful export (T13
  // in the intake rebuild plan). The brief has to survive past launch, so it needs its own
  // debounced save straight to the file the export route never touches. Watches only `brief`
  // (not the whole bundle) so an unrelated Studio edit doesn't trigger an extra write here.
  useEffect(() => {
    if (!hydrated) return;
    briefSaver.current?.schedule({ slug, brief });
  }, [hydrated, slug, brief]);

  // Nothing typed is lost on closing the tab: send whatever is queued now, keepalive. (This
  // browser's storage already holds every change; this covers the server copies.)
  useEffect(() => {
    const flush = () => {
      void draftSaver.current?.flush({ keepalive: true });
      void briefSaver.current?.flush({ keepalive: true });
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);

  // ── Undo/redo — two view-scoped stacks (Intake vs Studio) ─────────────────
  // Each step's undo/redo drives its own stack. Both snapshots include `edits` (shared: the
  // Intake missing-field queue and Studio inline editing both write it). Accepted limitation:
  // editing an Intake field AFTER a Studio snapshot, then undoing in Studio, can revert that
  // Intake edit — rare in the linear Intake → Studio flow.
  const applyIntakeSnapshot = useCallback((s: ContentSnapshot) => {
    setVertical(s.vertical);
    setImported(s.imported);
    setGenerated(s.generated);
    setEdits(s.edits);
  }, []);
  const intakeHistory = useHistory({ vertical, imported, generated, edits }, applyIntakeSnapshot);

  const applyStudioSnapshot = useCallback(
    (s: { edits: Record<string, unknown>; selections: Selections; skins: SkinSelections; order: string[]; siteComposition: SiteComposition }) => {
      setEdits(s.edits);
      setSelections(s.selections);
      setSkins(s.skins);
      setOrder(s.order);
      setSiteComposition(s.siteComposition);
    },
    [],
  );
  const studioHistory = useHistory({ edits, selections, skins, order, siteComposition }, applyStudioSnapshot);

  // Stable per-stack checkpoint fns (the hook memoizes these; the returned object is fresh
  // each render but its members are stable, so downstream callbacks stay referentially stable).
  const intakeCheckpoint = intakeHistory.checkpoint;
  const intakeCheckpointEdit = intakeHistory.checkpointEdit;
  const studioCheckpoint = studioHistory.checkpoint;
  const studioCheckpointEdit = studioHistory.checkpointEdit;

  // The active step's undo/redo — drives the keyboard shortcut and, for Intake, the navbar.
  const activeUndo = step === 'studio' ? studioHistory.undo : step === 'intake' ? intakeHistory.undo : null;
  const activeRedo = step === 'studio' ? studioHistory.redo : step === 'intake' ? intakeHistory.redo : null;

  // Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z (and Ctrl+Y), routed to the active step's stack. Skipped while
  // a contenteditable has focus: that's the preview's inline <E> editor, where the browser's own
  // text-level undo is what the operator means. Bound here (not in the hook) so the two stacks
  // don't both listen; only the active step responds.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k !== 'z' && k !== 'y') return;
      const el = document.activeElement as HTMLElement | null;
      if (el?.isContentEditable) return;
      if (!activeUndo || !activeRedo) return;
      e.preventDefault();
      if (k === 'y' || e.shiftKey) activeRedo();
      else activeUndo();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeUndo, activeRedo]);

  // Switching vertical swaps the whole preset baseline — undoable on the Intake stack.
  const changeVertical = useCallback((v: VerticalId) => {
    intakeCheckpoint();
    setVertical(v);
  }, [intakeCheckpoint]);

  // ── Content setters ──────────────────────────────────────────────────────
  const setField = useCallback((path: string, value: unknown) => {
    (step === 'studio' ? studioCheckpointEdit : intakeCheckpointEdit)();
    setEdits((e) => {
      // A whole-array write (Brand-drawer add/remove/reorder) supersedes any per-item leaf edits
      // beneath it. Without this, stale leaves like `work.projects.<i>.image.url` / `.t` get
      // re-applied by applyEdits ONTO the shortened array — resurrecting deleted items and
      // corrupting survivors. Their values are already baked into `value` (read from `effective`),
      // so dropping the descendants is lossless.
      const base = Array.isArray(value)
        ? Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(path + '.')))
        : e;
      return { ...base, [path]: value };
    });
  }, [step, studioCheckpointEdit, intakeCheckpointEdit]);
  /** The Brief stage's own edits — always on the Intake stack, regardless of which outer
   *  step is active, since the Brief only exists on the Intake step. */
  const updateBrief = useCallback((mutate: (b: CopyBrief) => CopyBrief) => {
    intakeCheckpointEdit();
    setBrief((b) => mutate(b));
  }, [intakeCheckpointEdit]);
  /**
   * Apply a saved bundle to state.
   *
   * Takes a Partial deliberately: every bundle written before the intake-input fields
   * existed is missing them, so this has to default rather than assign `undefined` into a
   * controlled input (React would flip the textarea to uncontrolled and warn).
   */
  const applyBundle = useCallback((b: Partial<WizardBundle>) => {
    setVertical(b.vertical ?? verticalFromIntake(seed) ?? DEFAULT_VERTICAL);
    setImported(b.imported ?? null);
    setGenerated(b.generated ?? null);
    setEdits(b.edits ?? {});
    setSelections(b.selections ?? {});
    setSkins(b.skins ?? {});
    setOrder(b.order ?? []);
    // Falls back to the durably-saved brief (site.ts's _meta.copyBrief, P4 of the intake
    // rebuild) rather than an empty one — a bundle can be missing the key entirely (an old
    // save predating the Brief stage) or the client's localStorage can simply be gone, and
    // either way the brief the operator built last time should still be there.
    const nextBrief = normalizeVerdicts(b.brief ?? (seed?._meta.copyBrief as CopyBrief | undefined) ?? emptyCopyBrief());
    // Once the intake has run, opening it lands on Still to do (lib/intake-steps.ts). Decided
    // here, at hydration: IntakeStep's own mount check runs before the bundle is applied on a
    // fresh page load, so it alone would read the empty initial brief and miss lastRunAt.
    setIntakeStage(landingStepId(b.intakeStage, nextBrief.lastRunAt));
    setBrief(nextBrief);
    setCopyModel(b.copyModel ?? DEFAULT_MODEL_ID);
    setReviewDraft(b.reviewDraft ?? null);
    // Prefer a saved composition; otherwise lift the legacy selections/order (existing clients),
    // otherwise the default 4-page site. ensureSectionIds backfills stable ids on any composition
    // that predates them (older bundles, legacy lifts) so per-section styling can key off them.
    //
    // The three-way choice lives in compositionFromBundle (lib/pages.ts) rather than inline,
    // because the inline version was `b.selections || b.order` — and `{}`/`[]` are truthy, so an
    // empty bundle lifted to a one-page site with no sections instead of falling back to the
    // default. That is testable now, and tested.
    setSiteComposition(ensureSectionIds(compositionFromBundle(b, defaultCompositionFor)));
    // `seed` is read for the durable-brief fallback, so it belongs in the deps — an empty
    // array here would pin this callback to the first client's intake.
  }, [seed]);
  // Each of these replaces a whole content layer, so each is one undo step (Intake stack).
  /**
   * Fold a generation result into the generated layer.
   *
   * MERGE, not replace. This was `setGenerated(partial)` back when generation was always
   * all-or-nothing, so replacing was equivalent. Once you can regenerate a subset, replacing
   * would silently drop every section that wasn't in the request.
   *
   * The spread is section-level — `generated` is keyed by section name — which is exactly the
   * granularity per-section regeneration needs. `onClearGenerated` remains the way to remove
   * sections; this path only ever adds or overwrites the ones that came back.
   */
  const applyGenerated = useCallback((partial: Partial<SiteContent>) => {
    intakeCheckpoint();
    setGenerated((prev) => ({ ...(prev ?? {}), ...partial }));
  }, [intakeCheckpoint]);
  const clearGenerated = useCallback(() => {
    intakeCheckpoint();
    setGenerated(null);
  }, [intakeCheckpoint]);
  /**
   * Set (or, with `value === undefined`, remove) one top-level key of the generated overlay.
   * Backs the Review stage's per-section "Revert" — restoring a section to what it was
   * before the last run means either putting back that run's OWN prior value (when one
   * exists) or removing the key entirely so the merge falls through to imported/preset
   * content, and `undefined` is what signals "no prior value" through to here.
   */
  const setGeneratedSection = useCallback((section: string, value: unknown) => {
    intakeCheckpoint();
    setGenerated((prev) => {
      const next: Record<string, unknown> = { ...(prev ?? {}) };
      if (value === undefined) delete next[section];
      else next[section] = value;
      return Object.keys(next).length ? (next as Partial<SiteContent>) : null;
    });
  }, [intakeCheckpoint]);
  // The Reset text edits button lives in the Studio control bar — one undo step on the Studio stack.
  const resetEdits = useCallback(() => {
    studioCheckpoint();
    setEdits({});
  }, [studioCheckpoint]);
  // A colour preset from the Studio's Colors drawer: the whole palette, one undo step on the Studio
  // stack (lib/colorPresetEdits.ts says what else it clears).
  const applyColorPreset = useCallback((palette: PresetPalette) => {
    studioCheckpoint();
    setEdits((e) => withColorPreset(e, palette));
  }, [studioCheckpoint]);
  // A pairing from the Studio's Fonts drawer: all six typography fields together, one undo step.
  const applyFont = useCallback((id: string) => {
    studioCheckpoint();
    setEdits((e) => ({ ...e, 'brand.typography': typographyFor(id) }));
  }, [studioCheckpoint]);
  // "Use these colors" in the drawer's From a logo tab: never called any other way (D2, 2026-11-28).
  const applyGeneratedPalette = useCallback((palette: PresetPalette, name: string, source?: PresetPalette) => {
    studioCheckpoint();
    setEdits((e) => withGeneratedPalette(e, palette, name, source));
  }, [studioCheckpoint]);
  // Replace the whole working copy from the JSON editor: the pasted object becomes the
  // imported baseline and per-field edits/generated are cleared so it's authoritative.
  const replaceContent = useCallback((site: SiteContent) => {
    intakeCheckpoint();
    setImported(site);
    setGenerated(null);
    setEdits({});
  }, [intakeCheckpoint]);

  // ── A site.ts rewritten outside the wizard (lib/siteDrift.ts) ────────────
  const siteDrifted = hydrated && currentSiteFp !== null && siteFp !== currentSiteFp;
  const driftLayers = useMemo(
    () => (siteDrifted ? hidingLayers({ imported, seed, edits, generated: generated as Record<string, unknown> | null }) : []),
    [siteDrifted, imported, seed, edits, generated],
  );
  /** Keep the draft as it is: the banner stays away until site.ts changes again. */
  const keepDraft = useCallback(() => setSiteFp(currentSiteFp), [currentSiteFp]);
  /** Reload site.ts under the draft, dropping the layers the operator chose to drop. One undo step. */
  const reloadSite = useCallback((drop: { kind: 'edit' | 'generated'; key: string }[]) => {
    const next = reloadedLayers({ seed, edits, generated, drop });
    intakeCheckpoint();
    setImported(next.imported as SiteContent | null);
    setEdits(next.edits);
    setGenerated(next.generated);
    setSiteFp(next.siteFingerprint);
  }, [seed, edits, generated, intakeCheckpoint]);

  // ── Page composition setters (multi-page studio) ─────────────────────────
  // Apply the whole-site vertical template. Defaults to the current intake vertical; pass an
  // explicit id to apply any vertical's template (used by the "show all" QA mode in PageStudio).
  const applyVertical = useCallback((id?: TemplateId, carry?: { palette: PresetPalette; generated: GeneratedPick | null } | null) => {
    const target = id ?? vertical;
    const next = applyTemplate(target);
    if (!next) return;
    studioCheckpoint();
    setSiteComposition(ensureSectionIds(next));
    // The template owns the palette unless the operator picked one: drop any per-section color
    // overrides, so every token-driven surface renders the site's colors (fixes off-template/"pink"
    // section backgrounds). A Standard brings its industry preset's palette; another template its own.
    // The font is the client's (the Fonts drawer, 2026-12-20), so it stays: typographyAfterTemplate.
    // A pick stays on (Xander, 2026-12-15: "when a color is selected, it should persist"): PageStudio
    // passes `carry` (lib/palette-gen/wear.ts carryPalette), the same-named preset or the palette
    // made from the logo, worn and checked on the new template. With none, the template's default.
    const look = templateLook(target);
    setEdits((e) => {
      const base = { ...e, 'brand.typography': typographyAfterTemplate(e, look) };
      if (carry?.generated) return withGeneratedPalette(base, carry.palette, carry.generated.name, carry.generated.source);
      return withColorPreset(base, (carry?.palette ?? look.palette) as PresetPalette);
    });
  }, [vertical, studioCheckpoint]);
  /**
   * Swap a chrome slot's (nav/footer/seo) variant and/or skin. One function covers both the
   * Site style panel's "pick a different variant" (skin omitted → carries the old skin forward
   * only if still valid for the new variant) and its "change this skin" pill (name unchanged).
   */
  const setChrome = useCallback((categoryId: 'nav' | 'footer' | 'seo', name: string, skin?: SkinId) => {
    studioCheckpoint();
    setSiteComposition((prev) => {
      const current = prev.chrome[categoryId];
      const nextSkin = skin !== undefined
        ? (isValidSkin(name, skin) ? skin : undefined)
        : (current.name === name ? current.skin : (current.skin && isValidSkin(name, current.skin) ? current.skin : undefined));
      return { ...prev, chrome: { ...prev.chrome, [categoryId]: { categoryId, name, skin: nextSkin } } };
    });
  }, [studioCheckpoint]);

  // ── Builder setters (legacy layer used by deploy-diff reverts) ───────────
  const selectSkin = useCallback((categoryId: string, skin: SkinId) => {
    studioCheckpoint();
    setSkins((prev) => ({ ...prev, [categoryId]: skin }));
  }, [studioCheckpoint]);
  const deselect = useCallback((categoryId: string) => {
    studioCheckpoint();
    setSelections((prev) => { const next = { ...prev }; delete next[categoryId]; return next; });
    setSkins((prev) => { const next = { ...prev }; delete next[categoryId]; return next; });
  }, [studioCheckpoint]);
  // ── Deploy-dialog reverts ────────────────────────────────────────────────
  // Putting ONE change back to what's live, from the deploy diff. Separate from the setters
  // above because the value comes from the git baseline rather than from the studio.

  /**
   * Force one subtree back to a shipped value.
   *
   * Distinct from setField, which only drops descendant edits for an array write. It can afford
   * that: its value is read out of `effective`, so the descendants are already baked into it.
   * Here the value comes from the BASELINE, so any surviving edit beneath `path` would be
   * re-applied on top by applyEdits and quietly un-revert the row.
   *
   * checkpoint, not checkpointEdit: a revert is a discrete action, and letting two fast clicks
   * coalesce into one undo step would make Ctrl+Z restore more than the operator undid.
   */
  const revertField = useCallback((path: string, value: unknown) => {
    studioCheckpoint();
    setEdits((e) => ({
      ...Object.fromEntries(
        Object.entries(e).filter(([k]) => k !== path && !k.startsWith(path + '.')),
      ),
      [path]: value,
    }));
  }, [studioCheckpoint]);

  /**
   * Put a section back as ONE undo step: variant, skin, and — when it's being re-added — the
   * position it holds on the live site. select() alone would drop it at its canonical slot with
   * a default skin, and calling select + selectSkin separately would push two checkpoints for
   * what the operator experienced as one click.
   */
  const restoreSection = useCallback(
    (categoryId: string, name: string, skin?: SkinId, atIndex?: number) => {
      studioCheckpoint();
      pendingInsert.current = atIndex === undefined ? null : { id: categoryId, at: atIndex };
      setSelections((prev) => ({ ...prev, [categoryId]: name }));
      setSkins((prev) => ({
        ...prev,
        [categoryId]: skin && isValidSkin(name, skin) ? skin : defaultSkin(name),
      }));
    },
    [studioCheckpoint],
  );

  /**
   * Restore a known page order. Sections in `next` that are no longer on the page are dropped;
   * sections on the page that `next` doesn't mention are KEPT and appended — silently deleting
   * them would be a loss the "Reordered" row never advertised.
   */
  const setOrderTo = useCallback((next: string[]) => {
    studioCheckpoint();
    setOrder((prev) =>
      enforcePins([
        ...next.filter((id) => prev.includes(id)),
        ...prev.filter((id) => !next.includes(id)),
      ]),
    );
  }, [studioCheckpoint]);

  // deselect/selectSkin already do exactly what a revert of an added section / changed skin
  // needs, checkpoint included — reuse them rather than writing near-duplicates.
  const reverts = useMemo<StudioReverts>(
    () => ({
      field: revertField,
      restoreSection,
      removeSection: deselect,
      setSkin: selectSkin,
      setOrder: setOrderTo,
    }),
    [revertField, restoreSection, deselect, selectSkin, setOrderTo],
  );

  // ── Hydration ─────────────────────────────────────────────────────────────
  /**
   * Load this client's saved work: its localStorage bundle, or a fresh one from the seed
   * the server read out of clients/{slug}/site.ts.
   *
   * This is what step 1 used to do on choose. It has to live down here because it needs
   * applyBundle and both history stacks, and it opens `hydrated` so the persist effect
   * above knows the state it's looking at is real — see the note there.
   *
   * Safe to run twice (Strict Mode does): it only reads storage, and nothing has written to
   * storage until the render that shows what it applied.
   */
  useEffect(() => {
    // On a trade mockup, only a copy from the lead it holds now may open: a browser copy or a
    // server draft from an earlier lead (or from the mockup at rest) is someone else's site.
    const fits = (b: unknown) => bundleFitsBuild({ isMockup, previewSession }, b);
    const savedCopy = readBundle(slug);
    const saved = fits(savedCopy) ? savedCopy : null;
    const draftBundle = fits(serverDraft) ? serverDraft : null;
    // A draft saved after the repo was last written opens as saved; only older work loses to the
    // repo (startingBundle). Before 2026-11-12 the repo won on every reload, which threw away the
    // intake's typed facts and the copy run for every onboarded client.
    const start = startingBundle({
      saved,
      server: draftBundle as Partial<WizardBundle> | null,
      exported,
      exportedAt,
    });

    if (start.from === 'disk') {
      // ── Already exported: DISK WINS, for CONTENT. ───────────────────────────────────
      // The repo is what the client's site actually is, so opening the studio shows that
      // and nothing else. A stale localStorage draft from some earlier session must not
      // quietly present itself as the live page — being wrong about what's deployed is far
      // worse than losing an unsaved experiment, and deploying is how work is saved now.
      //
      // The intake INPUTS are carried across anyway. They aren't content and can't
      // misrepresent what's deployed — they're the brief you wrote — and an exported client
      // is precisely when you come back to tweak the guidance and regenerate.
      //
      // `siteComposition` is passed through when the MANIFEST supplied it, so a multi-page
      // site opens as the multi-page site it is. Falling back to the parsed legacy
      // selections/order is strictly for pre-manifest repos, and is lossy by nature — it
      // describes home only. compositionFromBundle then lifts it, and (critically) now falls
      // back to the 4-page default instead of producing an empty one-page site when the parse
      // yielded nothing. "Disk wins" must never mean "disk said nothing, so ship nothing".
      //
      // Disk wins, but not over a site.ts changed since the export (lib/repoSiteDrift.ts). On
      // _e2e_test_starter (2026-12-22) site.ts gained a canonical, the licence, prices and a contact
      // fix after the export; this open marked the repo as agreeing, and Deploy would have shipped the
      // old content. diskStart compares them (or trusts the export's record); when site.ts has moved
      // on, the banner shows, and the Studio's palette and type ride as edits so a reload keeps them.
      const disk = diskStart({ exportedContent: exportedContent ?? null, seed, agreedFingerprint: agreedSiteFp ?? null });
      applyBundle({
        // The disk-wins branch must still honour the client's stated industry (an intake input,
        // carried across like the other inputs below) — hardcoding DEFAULT_VERTICAL ('hvac') here
        // made every already-exported non-HVAC client's SEO titles default to HVAC.
        vertical: verticalFromIntake(exportedContent ?? seed) ?? DEFAULT_VERTICAL,
        // What was exported, palette and type included — not the intake, which never saw them.
        imported: exportedContent ?? seed,
        generated: null,
        edits: disk.edits,
        siteComposition: manifest ?? undefined,
        selections: composition?.selections,
        skins: composition?.skins,
        order: composition?.order,
        intakeStage: saved?.intakeStage ?? draftBundle?.intakeStage as IntakeStageId | undefined,
        brief: (saved?.brief ?? draftBundle?.brief as CopyBrief | undefined) ?? (seed?._meta.copyBrief as CopyBrief | undefined),
        copyModel: saved?.copyModel ?? draftBundle?.copyModel as string | undefined,
        reviewDraft: saved?.reviewDraft ?? (draftBundle?.reviewDraft as ReviewDraft | null | undefined),
      });
      // The repo agrees with today's site.ts unless diskStart found site.ts changes it lacks.
      setSiteFp(disk.lags.length ? null : currentSiteFp);
      setDriftOnRepo(disk.lags.length > 0);
    } else {
      // ── A saved draft (the newer of this browser's and the server's), else a fresh start. ──
      applyBundle(start.bundle ?? freshBundle(seed));
      // A draft that lags site.ts keeps its old fingerprint (none, if it predates them), so the
      // banner shows and the export refuses until the operator chooses (lib/siteDrift.ts).
      const draft = start.bundle as Partial<WizardBundle> | null;
      setSiteFp(draft && draftLagsSite(draft, seed) ? (draft.siteFingerprint ?? null) : currentSiteFp);
      setDriftOnRepo(Boolean(draft) && draftOnRepoBaseline(draft as Partial<WizardBundle>, exportedContent));
    }

    // Undo across a client switch would restore another client's content into this one.
    intakeHistory.clear();
    studioHistory.clear();
    // Batched with applyBundle's setState calls, so the gate opens in the same render that
    // shows the applied bundle — never in one still showing the initial state.
    markHydrated(slug);
    // Re-runs only on a client change, which in practice means a remount from the router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  // ── Navigation ───────────────────────────────────────────────────────────
  // Entering or leaving Onboard is a history entry (pushState, which Next's router follows), so
  // Back returns to the step you came from, as it did when Onboard was its own route.
  function go(nextIndex: number) {
    if (nextIndex < 0 || nextIndex > BUILD_STEPS.length - 1 || nextIndex === stepIndex) return;
    if (nextIndex === ONBOARD_STEP) {
      if (onboardGate.enabled) window.history.pushState(null, '', onboardHref(slug, searchParams));
      return;
    }
    if (nextIndex === PROMOTE_STEP) {
      if (promoteGate?.enabled) window.history.pushState(null, '', promoteHref(slug, searchParams));
      return;
    }
    setSiteIndex(nextIndex);
    if (onOnboard || onPromote) window.history.pushState(null, '', siteStepHref(pathname, searchParams));
  }
  // The runbook's phase, kept in the URL so a reload stays on it.
  const showPhase = useCallback((phaseId: string) => {
    window.history.replaceState(null, '', phaseHref(window.location.pathname, new URLSearchParams(window.location.search), phaseId));
  }, []);

  const variants = stepVariants(reduce);

  // The step pills, defined once and rendered in exactly one place per step: the ToolBar strip
  // on Intake and Onboard (via NavSlot) or the PageStudio toolbar on Studio (via the stepNav
  // prop). Only one branch mounts at a time because `step` is one value, so there is no
  // duplicate-key risk. What each pill shows and opens is buildPills (lib/buildSteps.ts).
  const pills = buildPills({ active: step, siteStep, onboard: onboardGate, promote: promoteGate });
  const stepNav = (
    <div className="flex shrink-0 items-center gap-1.5" data-build-steps>
      {pills.map((p, i) => (
        <button
          key={p.id}
          type="button"
          data-build-step={p.id}
          aria-current={p.look === 'active' ? 'step' : undefined}
          onClick={() => p.clickable && go(i)}
          disabled={!p.clickable && p.look !== 'active'}
          title={p.title}
          className={[
            'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
            p.look === 'active'
              ? 'bg-accent text-[var(--accent-ink)]'
              : p.look === 'done'
              ? 'text-accent hover:bg-surface'
              : p.look === 'open'
              ? 'text-fg2 hover:bg-surface hover:text-fg'
              : 'cursor-default text-fg3/60',
          ].join(' ')}
        >
          <span
            className={[
              'flex h-4 w-4 items-center justify-center rounded-full text-2xs',
              p.look === 'active'
                ? 'bg-[var(--accent-ink)] text-accent'
                : p.look === 'done'
                ? 'bg-accent text-[var(--accent-ink)]'
                : 'border border-current',
            ].join(' ')}
          >
            {p.look === 'done' ? <Check size={9} weight="bold" /> : i + 1}
          </span>
          {p.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-uiCanvas">
      {promotedToast && (
        <div
          role="status"
          data-promoted-toast=""
          className="fixed bottom-4 right-4 z-[140] max-w-[460px] rounded-[10px] px-3.5 py-2.5 text-[13px]"
          style={{ background: 'var(--fg)', color: 'var(--bg)', boxShadow: '0 14px 30px -12px rgba(20,18,12,0.5)' }}
          onClick={() => setPromotedToast(null)}
        >
          {promotedToast}
        </div>
      )}
      {/* The step pills (Intake · Studio · Onboard). On Intake and Onboard they render in the
          ToolBar strip (below); on the Studio step they are handed to PageStudio and render inline
          in its toolbar, so the 40px strip collapses and the preview gets that height back. */}
      <NavSlot>
        {(step === 'onboard' || step === 'promote') && stepNav}
        {step === 'intake' && (
          <>
            {stepNav}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              {/* Undo/redo for the Intake step only — drives the Intake stack. The Studio step's
                  undo/redo lives in the PageStudio toolbar. */}
              <div className="flex items-center">
                <button
                  type="button"
                  onClick={intakeHistory.undo}
                  disabled={!intakeHistory.canUndo}
                  aria-label="Undo"
                  className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUUpLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={intakeHistory.redo}
                  disabled={!intakeHistory.canRedo}
                  aria-label="Redo"
                  className="rounded-md p-1.5 text-fg3 hover:bg-surface hover:text-fg disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUUpRight size={15} />
                </button>
              </div>
            </div>
          </>
        )}
      </NavSlot>

      {siteDrifted && (
        <SiteDriftBanner slug={slug} layers={driftLayers} onKeep={keepDraft} onReload={reloadSite} onRepoBaseline={driftOnRepo} />
      )}
      {draftConflict && (
        <div data-draft-conflict className="flex shrink-0 items-center gap-3 border-b px-6 py-2.5" style={{ borderColor: 'var(--danger)', background: 'var(--danger-glow)' }}>
          <p className="min-w-0 flex-1 text-sm font-semibold text-fg">{DRAFT_CONFLICT_TEXT.message}</p>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => window.location.reload()}>{DRAFT_CONFLICT_TEXT.reload}</button>
        </div>
      )}

      {/* ── Sliding step viewport ──────────────────────────────────────────── */}
      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence custom={dir} initial={false} mode="popLayout">
          <motion.div
            key={step}
            custom={dir}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition(reduce)}
            className="absolute inset-0"
          >
            {/* overflow-HIDDEN, not auto: the Intake step is two panes that each own their
                own scroll now, and a scroll container here would stack a second scrollbar
                on top of theirs. */}
            {step === 'intake' && (
              <div className="h-full overflow-hidden">
                <IntakeStep
                  slug={slug}
                  stage={intakeStage}
                  onStageChange={setIntakeStage}
                  vertical={vertical}
                  onVerticalChange={changeVertical}
                  effective={effective}
                  setField={setField}
                  generated={generated}
                  onGenerated={applyGenerated}
                  onClearGenerated={clearGenerated}
                  onSetGeneratedSection={setGeneratedSection}
                  onReplaceContent={replaceContent}
                  imported={imported}
                  // By id, never a number: go(2) once did nothing, left over from when picking a
                  // client was step 0, and 2 is now Onboard.
                  onDone={() => go(STUDIO_STEP)}
                  brief={brief}
                  onBriefChange={updateBrief}
                  copyModel={copyModel}
                  onCopyModelChange={setCopyModel}
                  pages={intakePages}
                  photoPlaces={intakePhotoPlaces}
                  edits={edits}
                  reviewDraft={reviewDraft}
                  onReviewDraftChange={setReviewDraft}
                  saveStatus={saveStatus}
                  onRetrySave={retrySave}
                />
              </div>
            )}

            {/* The runbook, unchanged, in its own chrome. .onboard-chrome re-asserts the console
                tokens that .studio-chrome (the build layout) swaps for the client's palette
                (globals.css), and the dotfield is the one /onboard had. */}
            {/* A trade mockup's close: Onboard is its first half, Promote its second. The client
                watches these on a screen share, so they render the close wizard's own words. */}
            {(step === 'onboard' || step === 'promote') && mockupClose && (
              <div className="onboard-chrome relative h-full text-fg" data-mockup-close={step}>
                <CloseWizard
                  key={step}
                  lead={mockupClose.lead}
                  initialOrder={mockupClose.order}
                  initialStep={step === 'promote' ? mockupClose.promoteStep : mockupClose.onboardStep}
                  formSeed={mockupClose.formSeed}
                  verticals={mockupClose.verticals}
                  a2pEnums={mockupClose.a2pEnums}
                  mockup={{ ...mockupClose.close, half: step === 'promote' ? 'promote' : 'onboard' }}
                />
              </div>
            )}

            {/* A mockup at rest: the close is a lead's, so the step asks which. */}
            {step === 'onboard' && isMockup && !mockupClose && (
              <div className="onboard-chrome relative h-full text-fg" data-mockup-onboard-rest>
                <div className="dotfield" aria-hidden />
                {previewSession ? (
                  <p role="status" className="relative z-10 mx-auto max-w-[560px] px-6 pt-16 text-sm text-fg2">{SITE_BUILD.heldUnreadable}</p>
                ) : (
                  <MockupLeadPick slug={slug} vertical={verticalOfMockupSlug(slug) ?? ''} />
                )}
              </div>
            )}

            {step === 'onboard' && !isMockup && (
              <div className="onboard-chrome relative flex h-full flex-col text-fg" data-onboard-step>
                <div className="dotfield" aria-hidden />
                {onboardMessage && (
                  <p role="status" data-onboard-notice className="relative z-10 mx-auto mt-4 w-full max-w-3xl shrink-0 rounded-[10px] border border-rule bg-panel px-4 py-3 text-sm text-fg2">
                    {onboardMessage}
                  </p>
                )}
                <OnboardTool slug={slug} phase={phaseFrom(searchParams)} onPhaseChange={showPhase} />
              </div>
            )}

            {step === 'studio' && (
              <div className="h-full">
                <PageStudio
                  stepNav={stepNav}
                  onNext={() => go(ONBOARD_STEP)}
                  siteFingerprint={siteFp}
                  previewSession={isMockup ? previewSession : null}
                  composition={siteComposition}
                  effective={effective}
                  categories={categories}
                  vertical={vertical}
                  slug={slug}
                  onApplyVerticalTemplate={(id, carry) => applyVertical(id, carry)}
                  onSetChrome={setChrome}
                  setField={setField}
                  onResetEdits={resetEdits}
                  onApplyColorPreset={applyColorPreset}
                  onApplyFont={applyFont}
                  onApplyGeneratedPalette={applyGeneratedPalette}
                  onUndo={studioHistory.undo}
                  onRedo={studioHistory.redo}
                  canUndo={studioHistory.canUndo}
                  canRedo={studioHistory.canRedo}
                  // A repo on disk means this client already has a site, whether the console
                  // or onboard.js made it: Re-export + Deploy, not Launch.
                  alreadyDeployed={repoOnDisk}
                  onExported={() => setRepoOnDisk(true)}
                  brandName={effective.brand?.name}
                  reverts={reverts}
                  briefFacts={briefFacts}
                  servicePicks={servicePicks}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
