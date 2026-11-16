'use client';
// The sales tool's Script tab (2026-11-16): Xander's cold-call script as a two-step wizard, filled
// from the lead card.
//
// Step 1 is one opener, picked from the card (a website means Opener A, otherwise Opener B), with
// the A / B / C switcher always on top so he can override it, Voicemail (C) included. Under A or B,
// four answers each open their script (step 2), which has Back and Start over. Voicemail has no
// answer step: it ends at step 1.
//
// A value from the card is marked as such; a value the card lacks stays a visible blank, never a
// guess. The words are in lib/cold-call-script.ts; don't put copy here.

import { useMemo, useState } from 'react';
import { ArrowCounterClockwise, CaretLeft } from '@phosphor-icons/react';
import type { QueuedLead } from '@/lib/leadTypes';
import {
  OPENERS,
  RESPONSES,
  SCRIPT_UI,
  WIZARD_UI,
  defaultOpener,
  fillScript,
  hasResponses,
  responseSection,
  scriptSection,
  scriptValues,
  type OpenerId,
  type ResponseId,
  type ScriptPart,
  type ScriptSection,
  type ScriptValues,
} from '@/lib/cold-call-script';

const FILLED_STYLE = { color: 'var(--accent)', background: 'rgba(31,111,120,0.10)', boxShadow: 'inset 0 -1.5px 0 rgba(31,111,120,0.45)' };
/** Like the source script's `.blank`: the coral accent, bold, in the body face, here also dashed-boxed. */
const BLANK_STYLE = { color: 'var(--accent-2)', borderColor: 'var(--accent-2)' };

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

function SectionCard({ section, values }: { section: ScriptSection; values: ScriptValues }) {
  return (
    <section
      aria-label={section.title}
      data-section={section.id}
      className="rounded-[12px] border border-rule px-3.5 pb-3.5 pt-3"
      style={{ background: 'var(--surface)' }}
    >
      <h4 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--accent-2)' }}>
        {section.title}
      </h4>
      <span className="meta mb-1 block" style={{ color: 'var(--accent-2)' }}>
        {SCRIPT_UI.say}
      </span>
      <p className="text-[17px] font-medium leading-[1.5] text-fg">
        {'“'}
        <Parts parts={fillScript(section.say, values)} />
        {'”'}
      </p>
      {section.note && (
        <p className="mt-3 border-t border-rule pt-2.5 text-[13.5px] leading-[1.45] text-fg2">
          <span className="meta mr-1.5">{SCRIPT_UI.note}</span>
          <Parts parts={fillScript(section.note, values)} />
        </p>
      )}
    </section>
  );
}

const PILL = 'rounded-[7px] border px-2.5 py-1 text-xs font-medium transition-colors';

export interface ScriptStepProps {
  lead: QueuedLead;
  /** The opener on screen: the card's pick unless he switched. */
  opener: OpenerId;
  /** The answer picked, which shows step 2. Null is step 1. */
  response: ResponseId | null;
  onOpener: (o: OpenerId) => void;
  onResponse: (r: ResponseId) => void;
  onBack: () => void;
  onStartOver: () => void;
}

/** What the tab shows for a given opener and answer. Pure, so the tests render every state. */
export function ScriptStep({ lead, opener, response, onOpener, onResponse, onBack, onStartOver }: ScriptStepProps) {
  const values = useMemo(() => scriptValues(lead), [lead]);
  const picked = defaultOpener(lead);
  const step2 = response !== null && opener !== 'openerC';

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-fg3">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-5 rounded-[4px]" style={FILLED_STYLE} />
          {SCRIPT_UI.fromCard}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-5 rounded-[4px] border border-dashed" style={BLANK_STYLE} />
          {SCRIPT_UI.blank}
        </span>
      </div>

      {/* The switcher is always there, on both steps: Voicemail is one click away. */}
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={WIZARD_UI.switcher}>
          {OPENERS.map((o) => {
            const on = o === opener;
            return (
              <button
                key={o}
                type="button"
                aria-pressed={on}
                data-opener={o}
                onClick={() => onOpener(o)}
                className={PILL}
                style={{
                  borderColor: on ? 'var(--accent)' : 'var(--rule)',
                  background: on ? 'rgba(31,111,120,0.10)' : 'transparent',
                  color: on ? 'var(--accent)' : 'var(--fg-2)',
                }}
              >
                {WIZARD_UI.openerLabel[o]}
              </button>
            );
          })}
        </div>
        {!step2 && opener === picked && (
          <p className="text-2xs text-fg3">{picked === 'openerA' ? WIZARD_UI.pickedA : WIZARD_UI.pickedB}</p>
        )}
      </div>

      {step2 ? (
        <>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onBack} className="btn btn-sm inline-flex items-center gap-1">
              <CaretLeft size={12} aria-hidden="true" /> {WIZARD_UI.back}
            </button>
            <button type="button" onClick={onStartOver} className="btn btn-sm inline-flex items-center gap-1">
              <ArrowCounterClockwise size={12} aria-hidden="true" /> {WIZARD_UI.startOver}
            </button>
          </div>
          <SectionCard section={scriptSection(responseSection(opener as 'openerA' | 'openerB', response))} values={values} />
        </>
      ) : (
        <>
          <SectionCard section={scriptSection(opener)} values={values} />
          {hasResponses(opener) && (
            <div className="flex flex-col gap-1.5">
              <span className="meta">{WIZARD_UI.theyAnswer}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {RESPONSES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    data-response={r}
                    onClick={() => onResponse(r)}
                    className="rounded-[10px] border border-rule px-3 py-2.5 text-left text-[14px] font-semibold text-fg transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    style={{ background: 'var(--surface)' }}
                  >
                    {WIZARD_UI.response[r]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function ScriptTab({ lead }: { lead: QueuedLead }) {
  // Null follows the card: a website typed in while on step 1 moves the opener to A.
  const [override, setOverride] = useState<OpenerId | null>(null);
  const [response, setResponse] = useState<ResponseId | null>(null);
  const opener = override ?? defaultOpener(lead);
  return (
    <ScriptStep
      lead={lead}
      opener={opener}
      response={response}
      onOpener={(o) => {
        setOverride(o);
        setResponse(null);
      }}
      onResponse={setResponse}
      onBack={() => setResponse(null)}
      onStartOver={() => {
        setOverride(null);
        setResponse(null);
      }}
    />
  );
}
