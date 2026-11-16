'use client';
// The sales tool's Script tab (2026-11-16): Xander's cold-call script, filled from the lead card.
//
// Every section always shows. A website on the card puts Opener A first and marks it; nothing on the
// card leads with nothing. A value from the card is marked as such; a value the card lacks stays a
// visible blank, never a guess. The words are in lib/cold-call-script.ts; don't put copy here.

import { useMemo } from 'react';
import type { QueuedLead } from '@/lib/leadTypes';
import { SCRIPT_UI, fillScript, leadOpener, orderedSections, scriptValues, type ScriptPart } from '@/lib/cold-call-script';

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

export default function ScriptTab({ lead }: { lead: QueuedLead }) {
  const values = useMemo(() => scriptValues(lead), [lead]);
  const sections = useMemo(() => orderedSections(lead), [lead]);
  const lead1 = leadOpener(lead);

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
      {sections.map((s) => {
        const first = s.id === lead1;
        return (
          <section
            key={s.id}
            aria-label={s.title}
            className="rounded-[12px] border px-3.5 pb-3.5 pt-3"
            style={{
              borderColor: first ? 'var(--accent)' : 'var(--rule)',
              background: first ? 'rgba(31,111,120,0.06)' : 'var(--surface)',
              boxShadow: first ? '0 0 0 1px var(--accent)' : undefined,
            }}
          >
            <h4 className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: 'var(--accent-2)' }}>
              {s.title}
              {first && (
                <span className="rounded-full px-2 py-px text-[9.5px] tracking-[0.08em]" style={{ background: 'var(--accent)', color: 'var(--bg)' }}>
                  {SCRIPT_UI.hasWebsite}
                </span>
              )}
            </h4>
            <span className="meta mb-1 block" style={{ color: 'var(--accent-2)' }}>
              {SCRIPT_UI.say}
            </span>
            <p className="text-[17px] font-medium leading-[1.5] text-fg">
              {'“'}
              <Parts parts={fillScript(s.say, values)} />
              {'”'}
            </p>
            {s.note && (
              <p className="mt-3 border-t border-rule pt-2.5 text-[13.5px] leading-[1.45] text-fg2">
                <span className="meta mr-1.5">{SCRIPT_UI.note}</span>
                <Parts parts={fillScript(s.note, values)} />
              </p>
            )}
          </section>
        );
      })}
    </>
  );
}
