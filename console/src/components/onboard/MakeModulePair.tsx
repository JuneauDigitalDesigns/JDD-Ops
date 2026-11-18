'use client';
// Faithful replicas of the two Make.com module panels the operator edits by hand.
//
// These are deliberately NOT themed to the console. Make's UI is white and this reproduces it —
// the whole point is that what's on screen matches what's in front of you in the other tab, so
// "do this" and "this is what it looks like" are the same picture. Every colour here is a
// literal, not a token, for exactly that reason.
//
// LAYOUT, as Make shows it (Xander, 2026-11-18): each module is drawn (MakeCanvas.tsx) to the LEFT
// of its own panel, and a dotted link runs DOWN from the Airtable module to the HTTP module, with
// Make's funnel on it. The link into Airtable, carrying the dropped-call filter's named pill, sits
// above the Airtable module. Read top to bottom: module and its window, link, module and its window.
// #181 drew both modules in one strip above two side-by-side panels; before that, each panel had a
// grey disc with a text glyph and a dot trail ran Airtable blue → Twilio red.
//
// Below the sm breakpoint (640px) each module stacks above its own panel, and the link runs between
// the Airtable panel and the HTTP module instead of down the module column.
//
// Clicking any expression box copies the RAW `{{…}}` text (never the prettified pill labels)
// and keeps that box marked, so a ten-field mapping is a visible checklist of how far you got.

import { useCallback, useState } from 'react';
import { ArrowsClockwise, Check } from '@phosphor-icons/react';
import { makeModulesForSite, type MakeField, type MakeModule, type MakeToken } from '@/lib/make-modules';
import type { ClientContext, SiteInfo } from '@/lib/types';
import { CANVAS_BG, Connector, FilterPill, ModuleGlyph } from './MakeCanvas';

const PILL: Record<MakeToken['k'], React.CSSProperties> = {
  var: { background: '#b4295c', color: '#fff' },
  varlt: { background: '#fdeef4', color: '#b4295c', border: '1px solid #f3bed3' },
  op: { background: '#3fae6a', color: '#fff' },
  fn: { background: '#eceef1', color: '#4a5159' },
  nl: { background: '#d9c9f2', color: '#5b3c96' },
  lit: { color: '#2b3137', fontSize: 12.5 },
  txt: { color: '#2b3137', fontSize: 12.5 },
};

function Pill({ token }: { token: MakeToken }) {
  const plain = token.k === 'lit' || token.k === 'txt';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        borderRadius: 3,
        fontSize: 11.5,
        fontWeight: 500,
        padding: plain ? '2px 2px' : '2px 6px',
        lineHeight: 1.45,
        whiteSpace: 'nowrap',
        ...PILL[token.k],
      }}
    >
      {token.t}
    </span>
  );
}

function ExprBox({ field, copied, onCopy }: { field: MakeField; copied: boolean; onCopy: (raw: string) => void }) {
  const [hover, setHover] = useState(false);
  const expr = field.expr!;
  const multi = expr.lines.length > 1;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onCopy(expr.raw)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCopy(expr.raw); } }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title="Click to copy"
      style={{
        position: 'relative',
        border: `1px solid ${copied ? '#2f9e5e' : hover ? '#2d7ff9' : '#d0d5db'}`,
        boxShadow: hover && !copied ? '0 0 0 3px rgba(45,127,249,.1)' : undefined,
        borderRadius: 3,
        background: copied ? '#f2fbf5' : '#fff',
        padding: multi ? 9 : '7px 9px',
        minHeight: 33,
        display: 'flex',
        flexDirection: multi ? 'column' : 'row',
        alignItems: multi ? 'flex-start' : 'center',
        flexWrap: multi ? 'nowrap' : 'wrap',
        gap: multi ? 3 : 4,
        cursor: 'pointer',
        transition: 'border-color .15s, box-shadow .15s, background .15s',
      }}
    >
      {expr.lines.map((line, i) => (
        <span key={i} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
          {line.map((tk, j) => <Pill key={j} token={tk} />)}
        </span>
      ))}
      <span
        style={{
          position: 'absolute', right: 7,
          top: multi ? 9 : '50%', transform: multi ? undefined : 'translateY(-50%)',
          fontSize: 9.5, fontWeight: 700, letterSpacing: '.03em',
          padding: copied ? '2px 7px' : 0, borderRadius: 999,
          background: copied ? '#2f9e5e' : 'transparent',
          color: copied ? '#fff' : '#9aa1a9',
          textTransform: copied ? 'none' : 'uppercase',
          opacity: copied ? 1 : hover ? 1 : 0,
          transition: 'opacity .18s',
          pointerEvents: 'none',
        }}
      >
        {copied ? '✓ copied' : 'copy'}
      </span>
    </div>
  );
}

function Switch() {
  return (
    <span style={{ width: 26, height: 14, borderRadius: 999, background: '#d4d9df', position: 'relative', flexShrink: 0, display: 'inline-block' }}>
      <span style={{ position: 'absolute', top: 2, left: 2, width: 10, height: 10, borderRadius: 999, background: '#fff' }} />
    </span>
  );
}

function Field({ field, copied, onCopy }: { field: MakeField; copied: boolean; onCopy: (raw: string) => void }) {
  if (field.group) {
    return (
      <div style={{ fontSize: 13, color: '#2b3137', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
        <span style={{ color: '#7b838c', fontSize: 9 }}>∨</span>{field.label}
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#2b3137' }}>
        <span style={{ color: '#7b838c', fontSize: 9, width: 10 }}>∨</span>
        {field.label}
        {field.required && <span style={{ color: '#e0384c', fontWeight: 700 }}>*</span>}
        {field.select?.map && (
          <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#868d96' }}>
            Map<Switch />
          </span>
        )}
      </span>

      {field.select && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div
            style={{
              flex: 1, minWidth: 0, border: `1px solid ${field.select.emphasis ? '#b4295c' : '#d0d5db'}`,
              borderRadius: 3, background: '#fff', padding: '7px 10px', fontSize: 13, color: '#2b3137',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: field.select.emphasis ? 600 : 400 }}>
              {field.select.value}
            </span>
            <span style={{ color: '#7b838c', fontSize: 9, flexShrink: 0 }}>∨</span>
          </div>
          {field.select.add && (
            <span style={{ border: '1px solid #d0d5db', borderRadius: 3, background: '#fff', fontSize: 13, padding: '7px 14px', color: '#2b3137' }}>
              Add
            </span>
          )}
          {field.select.refresh && (
            <span style={{ fontSize: 11.5, color: '#2d7ff9', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ArrowsClockwise size={11} /> Refresh
            </span>
          )}
        </div>
      )}

      {field.expr && <ExprBox field={field} copied={copied} onCopy={onCopy} />}

      {field.unmapped && (
        <div style={{
          border: '1px dashed #d0d5db', borderRadius: 3, background: '#f7f8f9', padding: '7px 9px',
          minHeight: 33, display: 'flex', alignItems: 'center', fontSize: 12.5, color: '#9aa1a9',
        }}>
          {field.unmapped}
        </div>
      )}

      {field.help && (
        <div style={{ fontSize: 11.5, color: field.warn ? '#b4295c' : '#868d96', lineHeight: 1.45, fontWeight: field.warn ? 600 : 400 }}>
          {field.help}
        </div>
      )}
    </div>
  );
}

/** Make's Save button is per-app: Airtable's is the Make purple, HTTP's is Make's HTTP blue. */
const SAVE_COLOR: Record<MakeModule['app'], string> = { airtable: '#6b4ee6', http: '#1f6feb' };

function Panel({
  module: mod, copiedKeys, onCopy,
}: {
  module: MakeModule;
  copiedKeys: Set<string>;
  onCopy: (key: string, raw: string) => void;
}) {
  // Fields after a `group` header render indented, exactly as Make nests "Record".
  let inGroup = false;
  return (
    <div data-make-panel={mod.app} style={{ display: 'flex', alignItems: 'stretch', minWidth: 0, flex: 1 }}>
      <div style={{
        flex: 1, minWidth: 0, background: '#fff', border: '1px solid #dfe3e8', borderRadius: 5,
        boxShadow: '0 10px 34px -16px rgba(16,24,40,.3)', display: 'flex', flexDirection: 'column',
        color: '#2b3137', maxHeight: 530,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '13px 15px 10px', flexShrink: 0 }}>
          <h4 style={{ fontSize: 16, fontWeight: 600, color: '#1e242b', margin: 0 }}>{mod.title}</h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: 13, color: '#7b838c', fontSize: 14 }}>
            <span>⋮</span><span>⤢</span><span>?</span><span>✕</span>
          </div>
        </div>
        <div style={{ height: 2, margin: '0 15px', borderRadius: 2, background: mod.accent, flexShrink: 0 }} />

        <div className="make-scroll" style={{ overflowY: 'auto', padding: '14px 15px 16px', display: 'flex', flexDirection: 'column', gap: 13, flex: 1 }}>
          {mod.fields.map((f, i) => {
            if (f.group) { inGroup = true; return <Field key={i} field={f} copied={false} onCopy={() => {}} />; }
            const key = `${mod.app}:${f.label}`;
            const node = (
              <Field
                key={key}
                field={f}
                copied={copiedKeys.has(key)}
                onCopy={(raw) => onCopy(key, raw)}
              />
            );
            return inGroup ? <div key={key} style={{ paddingLeft: 15 }}>{node}</div> : node;
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 15px', borderTop: '1px solid #e6e9ed', flexShrink: 0, background: '#fff', borderRadius: '0 0 5px 5px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#5b636b', marginRight: 'auto' }}>
            <Switch />Show advanced settings
          </span>
          <span style={{ border: '1px solid #d0d5db', background: '#fff', borderRadius: 3, padding: '7px 17px', fontSize: 13, color: '#2b3137' }}>Cancel</span>
          <span style={{ borderRadius: 3, padding: '7px 17px', fontSize: 13, color: '#fff', background: SAVE_COLOR[mod.app] }}>Save</span>
        </div>
      </div>
    </div>
  );
}

export default function MakeModulePair({ ctx, site }: { ctx: ClientContext; site: SiteInfo }) {
  const [copied, setCopied] = useState<Set<string>>(new Set());
  const modules = makeModulesForSite(ctx, site);

  const onCopy = useCallback((key: string, raw: string) => {
    void navigator.clipboard?.writeText(raw).catch(() => {});
    setCopied((prev) => new Set(prev).add(key));
  }, []);

  const total = modules.reduce((n, m) => n + m.fields.filter((f) => f.expr).length, 0);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="meta">
          Click any field to copy its expression — {copied.size} of {total} copied
        </span>
        {copied.size > 0 && (
          <button type="button" className="btn btn-xs" onClick={() => setCopied(new Set())}>
            Reset
          </button>
        )}
      </div>
      <div className="rounded-[10px] border p-4 sm:p-6" style={{ background: CANVAS_BG, borderColor: '#e2e2e2' }}>
        {/* The link in from the webhook, with the dropped-call filter's pill on it. */}
        <div data-make-incoming className="flex flex-col items-center sm:w-[200px]">
          <Connector kind="incoming" length={34} />
          <FilterPill />
          <Connector kind="incoming" length={22} />
        </div>

        {modules.map((mod, i) => {
          const last = i === modules.length - 1;
          return (
            <div key={mod.app}>
              <div data-make-row={mod.app} className="flex flex-col sm:flex-row sm:items-stretch sm:gap-6">
                {/* the module, to the left of its window; the link runs down from it to the next */}
                <div className="flex shrink-0 flex-col items-center pb-3 sm:w-[200px] sm:pb-0">
                  <ModuleGlyph mod={mod} addStub={last} />
                  {!last && (
                    <div className="hidden w-full flex-1 flex-col items-center pt-2 sm:flex">
                      <Connector kind="between" grow funnel />
                    </div>
                  )}
                </div>
                <div className={last ? 'min-w-0 flex-1' : 'min-w-0 flex-1 sm:pb-10'}>
                  <Panel module={mod} copiedKeys={copied} onCopy={onCopy} />
                </div>
              </div>
              {/* Narrow: the link runs between this window and the next module instead. */}
              {!last && (
                <div className="flex justify-center py-2 sm:hidden">
                  <Connector kind="between" length={58} funnel />
                </div>
              )}
            </div>
          );
        })}
      </div>
      {copied.size >= total && total > 0 && (
        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--ok)' }}>
          <Check size={14} weight="bold" /> Every field copied — save both modules, then confirm the scenario is Active.
        </div>
      )}
    </div>
  );
}
