'use client';
// One lead, opened (redesigned 2026-11-14, mockup "Lead Card and Site Preview" v3.3, approved by
// Xander).
//
// Header: the business, then who, the phone (a tel: link, so a phone opens its dialer, with a copy
// icon beside it), the source and when. Top right: Add to calendar, with Copy signup link under it.
// No overflow menu. Delete lead is anchored at the card's bottom right on every tab (2026-11-18), with
// any message (the delete confirmation, the unsaved-notes guard) stacked above it, never over it.
//
// Since 2026-11-15 (board mockup v4) the card has no way into the close wizard: dropping the lead
// on New client is the only one, so there is one funnel from lead to client. Opened from Client
// Lead Cards (`clientCard`), it shows what was saved about that client, without the Sales tool.
// Body: tabs by what we know (Overview, To do, Business, Call for call leads, Activity). The sales
// tool opens from a tab on the card's right edge.
//
// Stage is drag-only. Field edits auto-save on blur and are diffed into the activity trail.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, useReducedMotion } from 'framer-motion';
import { CARD_GROW_MS, cardGrown, nextToolPhase, toolShown, type ToolEvent, type ToolPhase } from '@/lib/salesToolMotion';
import type { CardEvent } from '@/lib/leadActivity';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { noteIsBlank } from '@/lib/notesHtml';
import { formatPhoneDisplay, toE164 } from '@jdd/schema';
import { isCompleteUsPhone, typePhone } from '@/lib/phoneInput';
import { CalendarPlus, Copy, EnvelopeSimple, Phone, Trash, Warning, X } from '@phosphor-icons/react';
import { LEAD_SOURCE_SHORT } from '@/lib/lead-meta';
import type { DemoCall, PlanInterest, QueuedLead } from '@/lib/leadTypes';
import { absoluteTime, relativeTime } from '@/lib/relativeTime';
import { leadFacts, leadRestrictedState, restrictedStateIn } from '@/lib/leadFacts';
import { reviewComplete } from '@/lib/leadFacts';
import { CARD, restrictedBanner } from '@/lib/lead-sales-ui-copy';
import { previewVertical, verticalLabel } from '@/lib/leadTrades';
import { SOURCE_ICON } from './LeadCard';
import SalesTool from './SalesTool';
import BusinessTab, { type SalesPatch } from './BusinessTab';
import { RATING_UI } from '@/lib/googleRatingInput';
import GoogleRatingField from './GoogleRatingField';
import LeadFiles from './LeadFiles';
import EmailTab from '../coldEmail/EmailTab';
import TodoTab from './TodoTab';
import CopyButton from './CopyButton';
import { COPY_UI } from '@/lib/leadCopy';
import { PLAN_LABELS } from '@jdd/schema';
import { TODO_UI, openTaskCount, type TaskOp } from '@/lib/leadTasks';

// Chips, so the short form (D7).
const PLAN_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(PLAN_LABELS).map(([id, l]) => [id, l.short]),
);

/** The formatted Notes editor (Tiptap) loads with the card, not with the board. */
const NotesEditor = dynamic(() => import('./NotesEditor'), {
  ssr: false,
  loading: () => null,
});

export type ModalPatch = SalesPatch & {
  notes?: string;
  lostReason?: string;
  name?: string;
  businessName?: string;
  phone?: string;
  email?: string | null;
  trade?: string | null;
  planInterest?: PlanInterest | null;
  /** A card action that changes nothing stored, for the trail (lib/leadActivity.ts CARD_EVENTS). */
  event?: CardEvent;
  /** One change to the To do list (lib/leadTasks.ts). */
  taskOp?: TaskOp;
  /** The To do tab was opened: Needs attention's "not opened for" clock starts again. */
  todoOpened?: true;
};

export type LeadModalTab = 'overview' | 'todo' | 'business' | 'email' | 'call' | 'activity';
type Tab = LeadModalTab;

function formatDuration(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, '0')}s`;
}

function signupUrl(siteUrl: string, plan: string | null): string {
  const base = siteUrl.replace(/\/$/, '');
  return plan ? `${base}/terms/accept?plan=${plan}` : `${base}/pricing`;
}

/**
 * Click-to-edit inline field. Blurs auto-save; Escape cancels.
 *
 * `autoEdit` mounts the field already open with its text selected, for a lead that was just
 * created by hand and whose placeholder name is the first thing you want to overwrite. The
 * select-on-focus is scoped to that path deliberately: applied to every field, it would mean
 * clicking into a phone number to fix one digit and destroying the whole value on the next
 * keystroke.
 */
function EditField({
  label, value, type = 'text', inputMode, format, valid, onSave, missingLabel, autoEdit, copy,
}: {
  label: string;
  value: string | undefined | null;
  type?: string;
  inputMode?: 'decimal' | 'numeric';
  /** Reformats as it's typed (the phone, lib/phoneInput.ts): prev, next and caret in; value and caret out. */
  format?: (prev: string, next: string, caret: number) => { value: string; caret: number };
  /** Only a value this accepts is saved (the phone: a complete US number). */
  valid?: (v: string) => boolean;
  onSave: (v: string | null) => void;
  missingLabel?: string;
  autoEdit?: boolean;
  /** A copy button after the value (2026-11-18): the value itself still opens the edit. */
  copy?: { text: string | null | undefined; label: string };
}) {
  // What the field shows for the stored value: formatted when it has a format. Opening and
  // closing the field without a change saves nothing, even when that differs from the stored text.
  const shown = format && value ? format('', value, value.length).value : value ?? '';
  const [editing, setEditing] = useState(Boolean(autoEdit));
  const [draft, setDraft] = useState(shown);
  const selectOnFocus = useRef(Boolean(autoEdit));
  const inputRef = useRef<HTMLInputElement | null>(null);
  const caretRef = useRef<number | null>(null);
  /** Enter on a value `valid` refuses: the field stays open with a danger edge. */
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(shown);
  }, [shown, editing]);

  // Put the caret back beside the digit it was beside, after the formatted value renders.
  useLayoutEffect(() => {
    if (caretRef.current === null || !inputRef.current) return;
    inputRef.current.setSelectionRange(caretRef.current, caretRef.current);
    caretRef.current = null;
  }, [draft]);

  // An incomplete value is never saved (2026-11-15, "(407" reached a lead's trail): Enter keeps the
  // field open, and leaving it puts the saved value back.
  const commit = (stayOnRefusal = false) => {
    const trimmed = draft.trim();
    if (trimmed === shown || trimmed === (value ?? '')) { setEditing(false); setRefused(false); return; }
    if (valid && !valid(trimmed)) {
      if (stayOnRefusal) { setRefused(true); return; }
      setEditing(false); setRefused(false); setDraft(shown);
      return;
    }
    setEditing(false);
    setRefused(false);
    onSave(trimmed || null);
  };

  // The label beside its value, not above it (2026-11-18): the card gives Notes that height.
  const labelEl = <div className="text-2xs text-fg3">{label}</div>;
  const ROW = 'grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-2.5';

  if (editing) {
    return (
      <div className={ROW} data-edit-field="">
        {labelEl}
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          ref={inputRef}
          type={type}
          inputMode={inputMode}
          value={draft}
          onChange={(e) => {
            setRefused(false);
            if (!format) { setDraft(e.target.value); return; }
            const next = format(draft, e.target.value, e.target.selectionStart ?? e.target.value.length);
            caretRef.current = next.caret;
            setDraft(next.value);
          }}
          onFocus={(e) => {
            if (!selectOnFocus.current) return;
            selectOnFocus.current = false;
            e.currentTarget.select();
          }}
          onBlur={() => commit()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commit(true); }
            if (e.key === 'Escape') { e.preventDefault(); setEditing(false); setRefused(false); setDraft(shown); }
          }}
          aria-invalid={refused || undefined}
          className="w-full rounded-[6px] border border-rule bg-transparent px-2 py-0.5 text-xs"
          style={refused ? { borderColor: 'var(--danger)' } : undefined}
        />
      </div>
    );
  }

  return (
    <div className={ROW} data-edit-field="">
      {labelEl}
      {value ? (
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setDraft(shown); setEditing(true); }}
            className="min-w-0 cursor-text truncate text-left text-xs text-fg hover:opacity-70"
          >
            {shown}
          </button>
          {copy?.text && <CopyButton text={copy.text} label={copy.label} />}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => { setDraft(''); setEditing(true); }}
          className="text-left text-xs text-fg3 hover:text-fg"
        >
          + {missingLabel ?? `Add ${label.toLowerCase()}`}
        </button>
      )}
    </div>
  );
}

/**
 * Below this width the modal and the sales tool don't fit side by side (790 + 40 + 480, plus the
 * gutters), so the tool lays itself over the modal's right side instead. The 40px gap leaves room
 * for the card's edge tab.
 */
const SIDE_BY_SIDE_MIN_PX = 1210;

/** Four pill buttons for plan interest. Clicking the active pill clears it. */
function PlanPills({
  value, onChange,
}: {
  value: PlanInterest | null;
  onChange: (v: PlanInterest | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {(['website', 'starter', 'growth', 'enterprise'] as const).map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(value === p ? null : p)}
          className="rounded-[7px] border px-2.5 py-1 text-xs transition-colors"
          style={{
            borderColor: value === p ? 'var(--accent)' : 'var(--rule)',
            background: value === p ? 'var(--accent-glow)' : 'transparent',
            color: value === p ? 'var(--accent)' : 'var(--fg-2)',
          }}
        >
          {PLAN_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

export default function LeadModal({
  lead, call, siteUrl, onClose, onPatch, onDelete, onAddToCalendar, startEditing, clientCard = false, canResumeClose = false, initialTab, onLeadChanged,
}: {
  lead: QueuedLead;
  call: DemoCall | null;
  siteUrl: string;
  onClose: () => void;
  onPatch: (patch: ModalPatch) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** Navigate to /calendar with this lead's details prefilled. Board owns navigation. */
  onAddToCalendar: () => void;
  /** Set by the board when this lead was just created by hand, so typing can start immediately. */
  startEditing?: 'businessName';
  /** Opened from Client Lead Cards: the lead card alone, with no Sales tool (Xander, 2026-11-15). */
  clientCard?: boolean;
  /** A close is under way and unpaid (lib/closeSteps.ts canResumeClose): offer to resume it. */
  canResumeClose?: boolean;
  /** The tab to open on: the board card's task and Needs attention open the To do tab. */
  initialTab?: LeadModalTab;
  /** A write made outside onPatch (a cold email sent from the Email tab) hands back the saved lead. */
  onLeadChanged?: (lead: QueuedLead) => void;
}) {
  /** The editor's HTML, and whether it holds an edit not yet saved (NotesEditor works that out). */
  const [notes, setNotes] = useState(lead.notes ?? '');
  const [notesDirty, setNotesDirty] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);
  const [signupCopied, setSignupCopied] = useState(false);
  const [lostInput, setLostInput] = useState(false);
  const [lostDraft, setLostDraft] = useState(lead.lostReason ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [closeBlocked, setCloseBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab ?? 'overview');
  /**
   * The sales tool beside this lead, in phases (lib/salesToolMotion.ts): the card grows first, then
   * the tool comes in; its own close runs the reverse. Its own tab and search state live inside it.
   */
  const reduceMotion = Boolean(useReducedMotion());
  const [toolPhase, setToolPhase] = useState<ToolPhase>('closed');
  const tool = (e: ToolEvent) => setToolPhase((p) => nextToolPhase(p, e, reduceMotion));
  /** The card at its tool size: taller, and with the tool's room beside it. */
  const toolOpen = cardGrown(toolPhase);
  const [toolOverlay, setToolOverlay] = useState(false);
  // The tool comes in once the card has grown.
  useEffect(() => {
    if (toolPhase !== 'growing') return;
    const t = setTimeout(() => tool('grown'), CARD_GROW_MS);
    return () => clearTimeout(t);
  }, [toolPhase]); // eslint-disable-line react-hooks/exhaustive-deps
  const notesDirtyRef = useRef(false);
  const activeTabRef = useRef<Tab>(initialTab ?? 'overview');
  notesDirtyRef.current = notesDirty;

  // Sync when a different lead is opened
  useEffect(() => {
    setNotes(lead.notes ?? '');
    setNotesDirty(false);
    setLostDraft(lead.lostReason ?? '');
    setLostInput(false);
    setConfirmDelete(false);
    setCloseBlocked(false);
    setTab(initialTab ?? 'overview');
  }, [lead.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // `lead.notes` can change while this modal is open (a refresh, another tab). NotesEditor picks it
  // up, never over the top of an edit made here.

  useEffect(() => {
    // A box inside the card that uses Esc itself (an inline edit, "+ Add new") marks it handled.
    // stopPropagation can't keep it from here: the app's React root is the document, the same
    // node this listens on (2026-11-14 click-through: Esc in an empty town box closed the card).
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      tryClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  function tryClose() {
    if (notesDirtyRef.current) { setCloseBlocked(true); return; }
    onClose();
  }

  // Opening the To do tab (2026-11-18) restarts Needs attention's "not opened for" clock for this lead.
  useEffect(() => {
    if (activeTabRef.current !== 'todo') return;
    void onPatch({ todoOpened: true }).catch(() => {});
  }, [tab, lead.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function run(patch: ModalPatch) {
    setBusy(true);
    try { await onPatch(patch); } finally { setBusy(false); }
  }

  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${SIDE_BY_SIDE_MIN_PX - 1}px)`);
    const sync = () => setToolOverlay(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // The phone as the card shows it: "(407) 555-0399" for any US number, however it was stored
  // (a demo call stores "+14075550399"); anything else as stored. The call link dials the number.
  const shownPhone = formatPhoneDisplay(lead.phone);

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(shownPhone);
      setPhoneCopied(true);
      setTimeout(() => setPhoneCopied(false), 1600);
    } catch { /* clipboard blocked */ }
  }

  /** Beside the plan chips, once one is picked (2026-11-18). Copying is in the lead's trail. */
  async function copySignup() {
    if (!lead.planInterest) return;
    try {
      await navigator.clipboard.writeText(signupUrl(siteUrl, lead.planInterest));
      setSignupCopied(true);
      setTimeout(() => setSignupCopied(false), 1600);
      void run({ event: 'signup-link-copied' });
    } catch { /* clipboard blocked */ }
  }

  const fromCall = lead.source === 'call';
  const isLost = lead.stage === 'lost';
  const SourceIcon = SOURCE_ICON[lead.source] ?? EnvelopeSimple;
  // A hand-created lead starts with these blank. Everything that would render an empty control
  // hides until there is something to render.
  const hasName = Boolean(lead.name?.trim());
  const hasPhone = Boolean(lead.phone?.trim());
  const activeTab: Tab = tab === 'call' && !fromCall ? 'overview' : tab;
  activeTabRef.current = activeTab;

  // ME / UT / CA (held off 2026-11-09): the main town first, else anything scanned.
  const banner = useMemo(() => {
    const fromMain = restrictedStateIn(lead.mainTown ?? '');
    if (fromMain) return restrictedBanner(fromMain, 'mainTown');
    const any = leadRestrictedState(lead);
    return any ? restrictedBanner(any, 'scan') : null;
  }, [lead]);

  const onFile = useMemo(() => {
    const v = leadFacts(lead);
    return {
      template: verticalLabel(previewVertical(lead)),
      towns: (v.facts.mainTown ? 1 : 0) + v.serviceTowns.length,
      photos: v.photos.length,
      reviews: v.reviews.filter(reviewComplete).length,
    };
  }, [lead]);

  const TABS: { id: Tab; label: string; count?: number }[] = [
    { id: 'overview', label: CARD.tabs.overview },
    { id: 'todo', label: TODO_UI.tab, count: openTaskCount(lead) },
    { id: 'business', label: CARD.tabs.business },
    // Cold email (2026-11-28): not on a client's card, which is past the cold email stage.
    ...(!clientCard && onLeadChanged ? [{ id: 'email' as const, label: 'Email' }] : []),
    ...(fromCall ? [{ id: 'call' as const, label: CARD.tabs.call }] : []),
    { id: 'activity', label: CARD.tabs.activity, count: lead.activity.length },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0"
        style={{ background: 'rgba(20,18,12,0.42)', backdropFilter: 'blur(2px)' }}
        onClick={tryClose}
      />

      {/* The modal and the sales tool share one row, always 86vh tall so the card grows about its
          own centre. The row itself lets clicks through to the backdrop, so clicking beside the
          panels still closes the lead (all at once: the card unmounts, nothing animates).
          The card is a fixed height (2026-11-18, more room for Notes): 80vh on its own, 86vh with the
          tool. Its height and the tool's slot beside it are CSS transitions, so the card grows and
          glides aside together, then the tool comes in (lib/salesToolMotion.ts). motion-safe: they
          are instant under prefers-reduced-motion. */}
      <div
        className={`pointer-events-none relative flex h-[86vh] w-full items-center justify-center ${toolOverlay ? 'max-w-[920px]' : ''}`}
      >
      <div
        data-lead-card=""
        className={`pointer-events-auto relative flex w-full min-w-0 max-w-[920px] flex-1 motion-safe:transition-[height] motion-safe:duration-200 motion-safe:ease-out ${
          toolOpen ? 'h-[86vh]' : 'h-[80vh]'
        }`}
      >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${lead.businessName} — lead`}
        className="panel relative flex w-full flex-col overflow-hidden"
      >
        {/* ── Header ── */}
        <div className="flex items-start gap-3 border-b border-rule px-5 py-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="truncate font-display text-xl font-semibold leading-none tracking-tightish">
              {lead.businessName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg2">
              {hasName && (
                <>
                  <span>{lead.name}</span>
                  <span className="text-fg3">·</span>
                </>
              )}
              {hasPhone && (
                <>
                  <span className="flex items-center gap-1.5">
                    <a
                      href={`tel:${toE164(lead.phone) ?? lead.phone.replace(/[^\d+]/g, '')}`}
                      className="flex items-center gap-1 font-semibold text-fg hover:underline"
                    >
                      <Phone size={11} weight="fill" /> {shownPhone}
                    </a>
                    <button
                      type="button"
                      onClick={copyPhone}
                      title={CARD.copyPhone}
                      aria-label={CARD.copyPhone}
                      className="flex items-center gap-1 rounded-[5px] border border-rule px-1 py-px text-[10.5px] text-fg3 hover:text-fg"
                    >
                      {phoneCopied ? CARD.copied : <Copy size={11} />}
                    </button>
                  </span>
                  <span className="text-fg3">·</span>
                </>
              )}
              <span className="flex items-center gap-1 text-fg3">
                <SourceIcon size={11} weight={fromCall ? 'fill' : 'regular'} />
                {LEAD_SOURCE_SHORT[lead.source] ?? 'Unknown source'}
              </span>
              <span className="text-fg3">·</span>
              <span className="text-fg3" title={absoluteTime(lead.receivedAt)}>
                {relativeTime(lead.receivedAt)}
              </span>
            </div>
          </div>
          <div className="ml-auto flex shrink-0 flex-col items-end gap-1.5">
            <div className="flex items-center gap-2">
              {/* The second way into the close wizard (2026-11-15), only once it has been opened and
                  used: an order saved and not yet paid. It reopens at the first unfinished step. */}
              {canResumeClose && (
                <Link
                  href={`/leads/${lead.id}/close`}
                  className="btn btn-sm btn-primary"
                >
                  {CARD.resumeClose}
                </Link>
              )}
              <button
                type="button"
                onClick={onAddToCalendar}
                className="btn btn-sm"
                style={{ background: 'var(--accent)', borderColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                title="Schedule a meeting with this lead"
              >
                <CalendarPlus size={13} /> Add to calendar
              </button>
              <button
                type="button"
                onClick={tryClose}
                aria-label="Close"
                className="shrink-0 rounded p-1 text-fg3 hover:text-fg"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* ── Maine, Utah, California ── */}
        {banner && (
          <div className="flex items-center gap-2 border-b border-rule px-5 py-2 text-xs font-medium" style={{ background: 'var(--warn-glow)', color: '#6b4510' }}>
            <Warning size={13} weight="fill" /> {banner}
          </div>
        )}

        {/* ── Lost banner ── */}
        {isLost && (
          <div className="border-b border-rule px-5 py-2.5" style={{ background: 'var(--surface)' }}>
            {lostInput ? (
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs text-fg3">Reason:</span>
                <input
                  // eslint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  value={lostDraft}
                  onChange={(e) => setLostDraft(e.target.value)}
                  placeholder="Why did it die?"
                  className="flex-1 rounded-[6px] border border-rule bg-transparent px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={async () => { await run({ lostReason: lostDraft }); setLostInput(false); }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => { setLostInput(false); setLostDraft(lead.lostReason ?? ''); }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-fg3">
                  Lost{lead.lostReason ? ` — ${lead.lostReason}` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => { setLostDraft(lead.lostReason ?? ''); setLostInput(true); }}
                  className="text-fg3 underline hover:text-fg"
                >
                  {lead.lostReason ? 'Edit reason' : '+ Add reason'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Tabs ── */}
        <div className="flex gap-0.5 border-b border-rule px-3.5" role="tablist" aria-label={lead.businessName}>
          {TABS.map((t) => {
            const on = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className="relative flex items-center gap-1.5 px-2.5 pb-2.5 pt-2.5 text-[13px] font-medium transition-colors"
                style={{ color: on ? 'var(--fg)' : 'var(--fg-3)' }}
              >
                {t.label}
                {t.count !== undefined && <span className="mono text-[10.5px] text-fg3">{t.count}</span>}
                {on && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-sm" style={{ background: 'var(--accent-2)' }} />}
              </button>
            );
          })}
        </div>

        {/* ── Body ── */}
        <div className="no-scrollbar flex-1 overflow-y-auto">
          {/* On Overview the body's own height, exactly (2026-11-18): Notes then takes the room left
              under the two columns and scrolls inside itself, instead of growing with its content
              past the card's bottom. Below Notes' minimum, the body scrolls. */}
          <div className={`flex flex-col px-5 py-4 ${activeTab === 'overview' ? 'h-full' : 'min-h-full'}`}>
            {activeTab === 'overview' && (
              // Compact columns over Notes (Xander, 2026-11-18: give Notes much more height). Left: the
              // contact fields (labels beside their values, no heading) and Plan, with the sign-up link
              // once a plan is picked. Right: On file (tight pills), Files, then the Google rating and
              // reviews. Notes across the card's whole width below, taking all the room left.
              <div className="flex min-h-0 flex-1 flex-col gap-4">
              <div className="grid grid-cols-2 gap-x-6">
                <div className="flex flex-col gap-3.5">
                  <section data-contact-fields="" className="flex flex-col gap-1.5">
                    <EditField
                      key={`business-${lead.id}`}
                      label="Business"
                      value={lead.businessName}
                      autoEdit={startEditing === 'businessName'}
                      onSave={(v) => { if (v) run({ businessName: v }); }}
                      copy={{ text: lead.businessName, label: COPY_UI.business }}
                    />
                    <EditField label="Name" value={lead.name} onSave={(v) => { if (v) run({ name: v }); }} />
                    <EditField label="Phone" value={lead.phone} type="tel" format={typePhone} valid={isCompleteUsPhone} onSave={(v) => { if (v) run({ phone: v }); }} />
                    <EditField label="Email" value={lead.email} type="email" missingLabel="Add email" onSave={(v) => run({ email: v })} copy={{ text: lead.email, label: COPY_UI.email }} />
                  </section>

                  <section data-plan="">
                    <div className="mb-1.5 text-2xs text-fg3">Plan</div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <PlanPills value={lead.planInterest} onChange={(p) => run({ planInterest: p })} />
                      {lead.planInterest && (
                        <button
                          type="button"
                          onClick={copySignup}
                          className="text-[11.5px] text-fg3 underline underline-offset-2 hover:text-fg"
                          title={`Copies the ${PLAN_LABEL[lead.planInterest]} sign-up link`}
                        >
                          {signupCopied ? CARD.copiedLink : CARD.copySignup}
                        </button>
                      )}
                    </div>
                  </section>

                  {lead.note && (
                    <section>
                      <h3 className="meta mb-2">What they said</h3>
                      <p className="whitespace-pre-wrap rounded-[10px] border border-rule p-3 text-xs leading-relaxed text-fg2">
                        {lead.note}
                      </p>
                    </section>
                  )}

                  {lead.convertedSlug && (
                    <p className="text-xs" style={{ color: 'var(--ok)' }}>
                      Became a client — <span className="mono">{lead.convertedSlug}</span>
                    </p>
                  )}

                </div>

                <div className="flex flex-col gap-3.5">
                  <section data-on-file="">
                    <h3 className="meta mb-1.5">{CARD.onFile}</h3>
                    {/* Tight pills, as wide as what they say (2026-11-18): no empty white space. */}
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        [onFile.template, CARD.tileTemplate],
                        [onFile.towns, CARD.tileTowns],
                        [onFile.photos, CARD.tilePhotos],
                        [onFile.reviews, CARD.tileReviews],
                      ].map(([n, l]) => (
                        <span key={String(l)} className="inline-flex items-baseline gap-1.5 rounded-full border border-rule px-2.5 py-0.5" style={{ background: 'var(--surface)' }}>
                          <b className="font-display text-[13px] font-bold leading-5">{n}</b>
                          <span className="text-[11px] text-fg3">{l}</span>
                        </span>
                      ))}
                    </div>
                  </section>

                  {/* Files kept on this machine only (lib/leadFiles.ts), 2026-11-18. */}
                  <LeadFiles leadId={lead.id} />

                  {/* The business's overall Google numbers, for the Script tab's "[X] stars with [X] reviews",
                      drawn like Google's. Not the preview's typed reviews. A blank is never sent. */}
                  <section data-google-rating="">
                    <div className="mb-1 text-2xs text-fg3">{RATING_UI.label}</div>
                    <GoogleRatingField
                      rating={lead.googleRating}
                      count={lead.googleReviewCount}
                      onRating={(r) => run({ googleRating: r })}
                      onCount={(n) => run({ googleReviewCount: n })}
                    />
                  </section>
                </div>
              </div>

              <section data-lead-notes="" className="flex min-h-[200px] flex-1 flex-col">
                <h3 className="meta mb-2">Notes</h3>
                <NotesEditor
                  key={lead.id}
                  leadId={lead.id}
                  value={lead.notes}
                  grow
                  onChange={(html, dirty) => { setNotes(html); setNotesDirty(dirty); }}
                />
                {notesDirty && (
                  // A blank never saves: an emptied note keeps the stored one (the route refuses it too).
                  <button type="button" className="btn btn-sm mt-2 self-start" disabled={busy || noteIsBlank(notes)} onClick={() => run({ notes })}>
                    Save notes
                  </button>
                )}
              </section>
              </div>
            )}

            {activeTab === 'todo' && <TodoTab lead={lead} onOp={(op) => onPatch({ taskOp: op })} />}

            {activeTab === 'business' && <BusinessTab lead={lead} onPatch={(p) => { void run(p); }} />}

            {activeTab === 'email' && onLeadChanged && <EmailTab lead={lead} onLeadChanged={onLeadChanged} />}

            {activeTab === 'call' && (
              <section className="max-w-[560px]">
                <h3 className="meta mb-2">The call</h3>
                {call ? (
                  <div className="flex flex-col gap-3 rounded-[10px] border border-rule p-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg2">
                      <span>{formatDuration(call.durationMs)}</span>
                      {call.outcome && (<><span className="text-fg3">·</span><span>{call.outcome}</span></>)}
                      {call.disconnectionReason && (<><span className="text-fg3">·</span><span className="text-fg3">{call.disconnectionReason}</span></>)}
                    </div>
                    {call.recordingUrl ? (
                      // eslint-disable-next-line jsx-a11y/media-has-caption
                      <audio controls preload="none" src={call.recordingUrl} className="w-full" />
                    ) : (
                      <p className="text-xs text-fg3">No recording on this call.</p>
                    )}
                    {call.summary && <p className="whitespace-pre-wrap text-xs leading-relaxed text-fg2">{call.summary}</p>}
                  </div>
                ) : (
                  <p className="text-xs text-fg3">The call record for this lead isn&apos;t in the queue anymore.</p>
                )}
              </section>
            )}

            {activeTab === 'activity' && (
              <ul className="flex flex-col gap-1.5">
                {[...lead.activity].reverse().map((a, i) => (
                  <li key={`${a.at}-${i}`} className="flex gap-2.5 text-xs">
                    <span className="mono w-[64px] shrink-0 text-fg3" title={absoluteTime(a.at)}>{relativeTime(a.at)}</span>
                    <span className="text-fg2">{a.text}</span>
                  </li>
                ))}
                {lead.activity.length === 0 && <li className="text-xs text-fg3">Nothing yet.</li>}
              </ul>
            )}
          </div>
        </div>

        {/* ── The foot (2026-11-18): Delete lead at the bottom right on every tab. Any message stacks
            above it in data-card-messages; the body above gives up the room, so the button never
            moves and nothing covers it. ── */}
        <div data-card-foot="" className="flex shrink-0 flex-col gap-2 border-t border-rule px-5 pb-3 pt-2.5">
          {(confirmDelete || closeBlocked) && (
            <div data-card-messages="" role="status" className="flex flex-col gap-2">
              {closeBlocked && (
                <div className="flex items-center gap-3 rounded-[10px] border border-rule px-3 py-2.5">
                  <p className="flex-1 text-xs text-fg2">Unsaved notes — discard?</p>
                  <button type="button" className="btn btn-sm" onClick={() => { setNotes(lead.notes ?? ''); setCloseBlocked(false); onClose(); }}>
                    Discard
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setCloseBlocked(false)}>
                    Keep editing
                  </button>
                </div>
              )}
              {confirmDelete && (
                <div className="flex items-center gap-3 rounded-[10px] border px-3 py-2.5" style={{ borderColor: 'rgba(210,84,47,0.35)', background: 'rgba(210,84,47,0.08)' }}>
                  <p className="flex-1 text-xs text-fg2">This is permanent — are you sure?</p>
                  <button type="button" className="btn btn-sm" disabled={busy} style={{ color: 'var(--danger)' }} onClick={() => onDelete(lead.id)}>
                    Delete
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              data-delete-lead=""
              aria-expanded={confirmDelete}
              className="flex items-center gap-1.5 px-0.5 py-1 text-xs font-medium hover:underline"
              style={{ color: 'var(--danger)' }}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash size={13} /> Delete lead
            </button>
          </div>
        </div>
      </div>

      {/* The sales tool's tab on the card's right edge. Live Leads only. */}
      {!clientCard && !(toolOpen && toolOverlay) && (
        <button
          type="button"
          onClick={() => tool('toggle')}
          aria-pressed={toolOpen}
          aria-label={CARD.salesTool}
          className="absolute -right-[31px] top-24 flex w-[31px] flex-col items-center rounded-r-[10px] border border-l-0 border-rule py-3.5 text-[12.5px] font-semibold"
          style={{
            background: toolOpen ? 'var(--panel)' : 'var(--accent)',
            color: toolOpen ? 'var(--accent)' : 'var(--accent-ink)',
            boxShadow: '6px 6px 18px -10px rgba(20,18,12,0.5)',
          }}
        >
          <span style={{ writingMode: 'vertical-rl', letterSpacing: '0.03em' }}>{CARD.salesTool}</span>
        </button>
      )}
      </div>

      {!clientCard && (() => {
        const panel = (
          <AnimatePresence onExitComplete={() => tool('gone')}>
            {toolShown(toolPhase) && (
              <SalesTool
                key="sales-tool"
                lead={lead}
                planInterest={lead.planInterest}
                onSetPlan={(p) => run({ planInterest: p })}
                onAddToCalendar={onAddToCalendar}
                onClose={() => tool('close')}
                overlay={toolOverlay}
              />
            )}
          </AnimatePresence>
        );
        // Over the card on a narrow window; beside it otherwise, in a slot that opens as the card
        // grows (width and gap together), so the card glides aside instead of jumping.
        return toolOverlay ? panel : (
          <div
            data-tool-slot=""
            aria-hidden={toolOpen ? undefined : true}
            className={`flex h-[86vh] shrink-0 motion-safe:transition-[width,margin] motion-safe:duration-200 motion-safe:ease-out ${
              toolOpen ? 'ml-10 w-[480px]' : 'ml-0 w-0'
            }`}
          >
            {panel}
          </div>
        );
      })()}
      </div>
    </div>
  );
}
