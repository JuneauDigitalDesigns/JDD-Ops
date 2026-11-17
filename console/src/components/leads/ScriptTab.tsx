'use client';
// The sales tool's Script tab: Xander's four-phase cold-call flow (2026-11-17), filled from the
// lead card.
//
// 1 Introduction → 2 Breaking the ice → 3 Opening the sale → 4 Booking. Each step shows its script
// and a "They say" row of answers that opens the next step. A no to the opening opens an objection
// script, with a way into the Objections tab. Voicemail is one click away from the top at any time.
// Back retraces the path taken; Start over returns to the introduction. The tab resets per lead
// (SalesTool keys it by lead id).
//
// A value from the card is marked as such; a value the card lacks stays a visible blank, never a
// guess. The words are in lib/cold-call-script.ts; don't put copy here.

import { useMemo, useState } from 'react';
import { ArrowCounterClockwise, CaretLeft, LinkSimple, Voicemail } from '@phosphor-icons/react';
import type { QueuedLead } from '@/lib/leadTypes';
import { SOCIAL_PLATFORM_LABEL } from '@/lib/leadSocialPages';
import { noteToText } from '@/lib/notesHtml';
import {
  PHASES,
  SCRIPT_UI,
  fillScript,
  hasWebsite,
  linesFor,
  scriptValues,
  step as stepOf,
  type ScriptPart,
  type ScriptValues,
  type StepId,
} from '@/lib/cold-call-script';

const FILLED_STYLE = { color: 'var(--accent)', background: 'rgba(31,111,120,0.10)', boxShadow: 'inset 0 -1.5px 0 rgba(31,111,120,0.45)' };
/** The coral accent, bold, in the body face, dashed-boxed: a blank to fill on the call. */
const BLANK_STYLE = { color: 'var(--accent-2)', borderColor: 'var(--accent-2)' };
const SMALL_BTN = 'btn btn-sm inline-flex items-center gap-1';

function Parts({ parts }: { parts: ScriptPart[] }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === 'text' ? (
          <span key={i}>{p.text}</span>
        ) : p.kind === 'filled' ? (
          <span key={i} data-slot={p.slot} data-filled="true" title={SCRIPT_UI.fromCard} className="rounded-[4px] px-[3px] font-bold" style={FILLED_STYLE}>
            {p.text}
          </span>
        ) : (
          <span key={i} data-slot={p.slot} data-filled="false" title={SCRIPT_UI.blank} className="whitespace-nowrap rounded-[4px] border border-dashed px-[3px] font-body font-bold" style={BLANK_STYLE}>
            {p.text}
          </span>
        ),
      )}
    </>
  );
}

function Reference({ lead }: { lead: QueuedLead }) {
  const pages = lead.socialPages ?? [];
  const site = hasWebsite(lead) ? lead.websiteUrl! : null;
  if (!pages.length && !site) return null;
  const link = 'inline-flex items-center gap-1 text-xs underline underline-offset-2 hover:text-[var(--accent)]';
  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-rule px-3 py-2.5" style={{ background: 'var(--panel)' }}>
      {pages.length > 0 && (
        <div data-ref="social">
          <span className="meta mb-1 block">{SCRIPT_UI.socialPages}</span>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {pages.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className={link}>
                <LinkSimple size={11} aria-hidden="true" /> {SOCIAL_PLATFORM_LABEL[p.platform]}
              </a>
            ))}
          </div>
        </div>
      )}
      {site && (
        <div data-ref="website">
          <span className="meta mb-1 block">{SCRIPT_UI.website}</span>
          <a href={site} target="_blank" rel="noopener noreferrer" className={link}>
            <LinkSimple size={11} aria-hidden="true" /> {site.replace(/^https?:\/\//, '').replace(/\/$/, '')}
          </a>
          <span className="meta mb-1 mt-2.5 block">{SCRIPT_UI.websiteNotes}</span>
          {/* Read-only, as plain text: the card's Notes are where he keeps his website notes. */}
          <p data-ref="notes" className="max-h-[180px] overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-fg2">
            {noteToText(lead.notes) || SCRIPT_UI.noNotes}
          </p>
        </div>
      )}
    </div>
  );
}

export interface ScriptStepViewProps {
  lead: QueuedLead;
  stepId: StepId;
  /** There is somewhere to go back to. */
  canBack: boolean;
  onGo: (to: StepId) => void;
  onBack: () => void;
  onStartOver: () => void;
  /** Opens the sales tool's Objections tab. */
  onObjections?: () => void;
}

/** What the tab shows for one step. Pure, so the tests render every step. */
export function ScriptStepView({ lead, stepId, canBack, onGo, onBack, onStartOver, onObjections }: ScriptStepViewProps) {
  const values: ScriptValues = useMemo(() => scriptValues(lead), [lead]);
  const s = stepOf(stepId);
  const lines = linesFor(s, lead);
  const onVoicemail = stepId === 'voicemail';

  return (
    <>
      {/* Where he is, and Voicemail, always at the top. */}
      <div className="flex items-center gap-2">
        <ol className="flex min-w-0 flex-1 flex-wrap items-center gap-1" aria-label={SCRIPT_UI.phases}>
          {PHASES.map((p) => {
            const here = s.phase === p.id;
            return (
              <li
                key={p.id}
                data-phase={p.id}
                aria-current={here ? 'step' : undefined}
                className="rounded-full border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: here ? 'var(--accent)' : 'var(--rule)',
                  background: here ? 'rgba(31,111,120,0.10)' : 'transparent',
                  color: here ? 'var(--accent)' : 'var(--fg-3)',
                }}
              >
                {p.n} {p.label}
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          aria-pressed={onVoicemail}
          data-go="voicemail"
          onClick={() => (onVoicemail ? onBack() : onGo('voicemail'))}
          className="inline-flex shrink-0 items-center gap-1 rounded-[7px] border px-2.5 py-1 text-xs font-semibold"
          style={{
            borderColor: onVoicemail ? 'var(--accent-2)' : 'var(--rule-strong)',
            background: onVoicemail ? 'var(--accent-2)' : 'transparent',
            color: onVoicemail ? 'var(--bg)' : 'var(--fg-2)',
          }}
        >
          <Voicemail size={13} aria-hidden="true" /> {SCRIPT_UI.voicemail}
        </button>
      </div>

      <div className="flex items-center gap-2">
        {canBack && (
          <button type="button" onClick={onBack} className={SMALL_BTN}>
            <CaretLeft size={12} aria-hidden="true" /> {SCRIPT_UI.back}
          </button>
        )}
        {(canBack || stepId !== 'intro') && (
          <button type="button" onClick={onStartOver} className={SMALL_BTN}>
            <ArrowCounterClockwise size={12} aria-hidden="true" /> {SCRIPT_UI.startOver}
          </button>
        )}
        <span className="ml-auto flex items-center gap-2.5 text-[11px] text-fg3">
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-[3px]" style={FILLED_STYLE} />
            {SCRIPT_UI.fromCard}
          </span>
          <span className="flex items-center gap-1">
            <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-[3px] border border-dashed" style={BLANK_STYLE} />
            {SCRIPT_UI.blank}
          </span>
        </span>
      </div>

      <section
        aria-label={s.title}
        data-step={s.id}
        className="flex flex-col gap-3 rounded-[12px] border border-rule px-3.5 pb-3.5 pt-3"
        style={{ background: 'var(--surface)' }}
      >
        <h4 className="text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--accent-2)' }}>
          {s.title}
        </h4>
        {lines.map((l, i) =>
          l.kind === 'cue' ? (
            <p key={i} data-line="cue" className="-mb-2 text-[12.5px] italic text-fg3">
              <Parts parts={fillScript(l.text, values)} />
            </p>
          ) : l.kind === 'talk' ? (
            // A talking point: his own words, with points to draw on. Not read out, so no quotes.
            <div key={i} data-line="talk" className="rounded-[10px] border border-dashed border-rule px-3 py-2.5" style={{ background: 'var(--panel)' }}>
              <span className="meta mb-0.5 block">{SCRIPT_UI.talk}</span>
              <p className="text-[14.5px] font-medium leading-[1.45] text-fg">
                <Parts parts={fillScript(l.text, values)} />
              </p>
              {l.bullets && l.bullets.length > 0 && (
                <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-[13.5px] leading-[1.45] text-fg2">
                  {l.bullets.map((b) => (
                    <li key={b} data-bullet="true">{b}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div key={i} data-line={l.kind}>
              <span className="meta mb-0.5 block" style={{ color: 'var(--accent-2)' }}>
                {l.kind === 'ask' ? SCRIPT_UI.ask : SCRIPT_UI.say}
              </span>
              <p className={l.kind === 'say' ? 'text-[17px] font-medium leading-[1.5] text-fg' : 'text-[15.5px] font-medium leading-[1.45] text-fg'}>
                {l.kind === 'say' && '“'}
                <Parts parts={fillScript(l.text, values)} />
                {l.kind === 'say' && '”'}
              </p>
            </div>
          ),
        )}
        {s.note && (
          <p className="border-t border-rule pt-2.5 text-[13.5px] leading-[1.45] text-fg2">
            <span className="meta mr-1.5">{SCRIPT_UI.note}</span>
            <Parts parts={fillScript(s.note, values)} />
          </p>
        )}
        {(s.showSocial || s.showWebsiteNotes) && <Reference lead={lead} />}
      </section>

      {s.answers.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="meta">{SCRIPT_UI.theyAnswer}</span>
          <div className="grid grid-cols-2 gap-1.5">
            {s.answers.map((a) => (
              <button
                key={a.id}
                type="button"
                data-answer={a.id}
                data-to={a.to}
                onClick={() => onGo(a.to)}
                className="rounded-[10px] border border-rule px-3 py-2.5 text-left text-[14px] font-semibold text-fg transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                style={{ background: 'var(--surface)' }}
              >
                {SCRIPT_UI.answer[a.id]}
              </button>
            ))}
          </div>
          {s.id === 'opening' && onObjections && (
            <button type="button" data-go="objections" onClick={onObjections} className="self-start text-xs text-fg2 underline underline-offset-2 hover:text-[var(--accent)]">
              {SCRIPT_UI.objections}
            </button>
          )}
        </div>
      ) : (
        <p data-ends="true" className="text-xs text-fg3">{SCRIPT_UI.ends}</p>
      )}
    </>
  );
}

export default function ScriptTab({ lead, onObjections }: { lead: QueuedLead; onObjections?: () => void }) {
  /** The path taken, so Back retraces it. Starts at the introduction. */
  const [path, setPath] = useState<StepId[]>(['intro']);
  const current = path[path.length - 1];
  return (
    <ScriptStepView
      lead={lead}
      stepId={current}
      canBack={path.length > 1}
      onGo={(to) => setPath((p) => (p[p.length - 1] === to ? p : [...p, to]))}
      onBack={() => setPath((p) => (p.length > 1 ? p.slice(0, -1) : p))}
      onStartOver={() => setPath(['intro'])}
      onObjections={onObjections}
    />
  );
}
