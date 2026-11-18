'use client';
// The Make canvas pieces the Make step lays out beside its two module panels.
//
// Drawn from a screenshot of the master scenario (Xander, 2026-11-18), in the screenshot's own pixel
// units, so every size and gap is the measured one; each glyph is then rendered at GLYPH_SCALE.
// What Make draws, and this copies:
//   - a large filled circle per module, in the app's colour, on a white ring;
//   - a half-circle connector stub either side in a lighter tint, the last one carrying a "+";
//   - dotted links between modules, with a funnel: a white pill naming the filter when there is
//     one (the dropped-call filter into Airtable), a bare grey funnel when there isn't;
//   - the name in bold with a grey id badge beside it, and a second line under it: the action for
//     Airtable, a POST pill and the path for HTTP.
//
// LAYOUT (Xander, 2026-11-18, correcting #181): each module sits to the LEFT of its own panel, the
// way Make opens a module's window beside it, and the dotted link runs DOWN from the Airtable module
// to the HTTP module. #181 put both modules in one strip above the two panels. MakeModulePair does
// the layout; this file only draws.
//
// The Airtable mark is drawn, not vendored: vendor/simple-icons-16.36.0 has only the six social
// marks the client sites use. It traces the white mark in the screenshot (lid, left flap, right
// face). Every colour is a literal sampled from the screenshot, like the panels beside it.

import type { MakeModule } from '@/lib/make-modules';
import { AIRTABLE_FILTER_NAME } from '@/lib/make-modules';

export const CANVAS_BG = '#f5f5f5';
const INK = '#333333';
const INK_2 = '#555555';
const BADGE_BG = '#dbdbdb';
const POST_BG = '#d9f4f7';
const POST_INK = '#316c73';
const FUNNEL = '#4a4a4a';

/** Module circle radius, the white ring around it, and the stubs, in screenshot pixels. */
const R = 66;
const RING = 71;
const STUB_R = 22;
const STUB_DX = 71;
/** The glyph is drawn at screenshot size and shown at this scale: a 99px circle. */
const GLYPH_SCALE = 0.75;
const VIEW_W = (STUB_DX + STUB_R + 3) * 2;
const VIEW_H = (RING + 4) * 2;

/** The link's dots: 13px across, 21px apart in the screenshot; scaled with the glyph. */
const DOT = 13 * GLYPH_SCALE;
const DOT_GAP = 21 * GLYPH_SCALE;
const LINK_COLORS = { incoming: ['#8dcee9', '#8dcee9'], between: ['#84d3f8', '#7dc0f0'] } as const;

/** Make's funnel: an outline when no filter is set, the same shape inside a named pill. */
function Funnel({ size = 12, color = FUNNEL }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="-6 -6 12 12" aria-hidden style={{ flexShrink: 0 }}>
      <path d="M-5.5 -5.5 h11 l-4.2 5.4 v5.1 l-2.6 1.4 v-6.5 z" fill="none" stroke={color} strokeWidth={1.3} strokeLinejoin="round" />
    </svg>
  );
}

/** Airtable's mark in white, centred on (0,0): the lid, the left flap, the right face. */
function AirtableMark() {
  return (
    <g fill="#fff" stroke="#fff" strokeWidth={3.2} strokeLinejoin="round">
      <path d="M-25.5 -12.2 L0 -23 L25.5 -12.8 L0 -2.8 Z" />
      <path d="M-29.4 -7 L-29.4 14.6 L-4.2 3.1 Z" />
      <path d="M3.6 3 L29.4 -7.2 L29.4 15.6 L3.6 25.8 Z" />
    </g>
  );
}

/** Make's HTTP icon in white, centred on (0,0): a globe with a pointer over its lower right. */
function HttpMark({ cutout }: { cutout: string }) {
  return (
    <g>
      <g fill="none" stroke="#fff" strokeWidth={3.6}>
        <circle cx={-4} cy={-3} r={25.5} />
        <ellipse cx={-4} cy={-3} rx={10.5} ry={25.5} />
        <line x1={-29.5} y1={-3} x2={21.5} y2={-3} />
      </g>
      {/* The pointer is stroked in the circle's colour so it cuts a gap into the globe. */}
      <path
        d="M14.5 4 L15.5 27 L21 21.6 L25 29.6 L29.6 27.6 L25.6 19.6 L33.4 19 Z"
        fill="#fff"
        stroke={cutout}
        strokeWidth={4}
        strokeLinejoin="round"
        paintOrder="stroke"
      />
    </g>
  );
}

/** The module as Make draws it: stubs, white ring, circle, the app's mark; then name and action. */
export function ModuleGlyph({ mod, addStub }: { mod: MakeModule; addStub: boolean }) {
  const shadowId = `make-module-shadow-${mod.app}`;
  return (
    <div data-make-module={mod.app} className="flex flex-col items-center" style={{ fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif' }}>
      <svg
        width={VIEW_W * GLYPH_SCALE}
        height={VIEW_H * GLYPH_SCALE}
        viewBox={`${-VIEW_W / 2} ${-VIEW_H / 2} ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${mod.title} ${mod.number}`}
      >
        <defs>
          <filter id={shadowId} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx={0} dy={3} stdDeviation={4} floodColor="#000" floodOpacity={0.14} />
          </filter>
        </defs>
        <circle cx={-STUB_DX} cy={0} r={STUB_R} fill={mod.stub} />
        <circle cx={STUB_DX} cy={0} r={STUB_R} fill={mod.stub} />
        {addStub && (
          <path d={`M${STUB_DX + 9} -6.5 v13 M${STUB_DX + 2.5} 0 h13`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />
        )}
        <circle cx={0} cy={0} r={RING} fill="#fff" />
        <circle cx={0} cy={0} r={R} fill={mod.accent} filter={`url(#${shadowId})`} />
        {mod.app === 'airtable' ? <AirtableMark /> : <HttpMark cutout={mod.accent} />}
      </svg>

      {/* name + id badge, then the action, or the method pill and path */}
      <div className="mt-1.5 flex items-center gap-2">
        <span style={{ fontSize: 13.5, fontWeight: 600, color: INK }}>{mod.title}</span>
        <span style={{ background: BADGE_BG, color: INK, fontSize: 11, fontWeight: 600, borderRadius: 3, padding: '0 5px', lineHeight: '17px' }}>
          {mod.number}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-1.5" style={{ fontSize: 12, color: INK_2 }}>
        {mod.canvas.method && (
          <span style={{ background: POST_BG, color: POST_INK, fontSize: 8.5, fontWeight: 700, letterSpacing: '.04em', borderRadius: 999, padding: '1px 6px' }}>
            {mod.canvas.method}
          </span>
        )}
        <span>{mod.canvas.label}</span>
      </div>
    </div>
  );
}

/** A dotted link running down the module column, coloured along a gradient like Make's. */
export function Connector({
  kind, grow = false, funnel = false, length,
}: {
  kind: 'incoming' | 'between';
  /** Fill the rest of the column, down to the next module. */
  grow?: boolean;
  /** Make's bare funnel beside the link: no filter on it. */
  funnel?: boolean;
  /** A fixed length in px, when not growing. */
  length?: number;
}) {
  const [from, to] = LINK_COLORS[kind];
  const mask = `radial-gradient(circle, #000 ${DOT / 2 - 0.25}px, transparent ${DOT / 2 + 0.25}px) center top / ${DOT}px ${DOT_GAP}px repeat-y`;
  return (
    <div
      data-make-link={kind}
      aria-hidden
      className={grow ? 'relative min-h-[64px] flex-1' : 'relative'}
      style={{ width: DOT, height: grow ? undefined : length }}
    >
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(${kind === 'incoming' ? 'to bottom, transparent, ' : 'to bottom, '}${from}${kind === 'incoming' ? ' 45%' : ''}, ${to})`,
          WebkitMask: mask,
          mask,
        }}
      />
      {funnel && (
        <span className="absolute top-1/2 -translate-y-1/2" style={{ left: DOT + 9 }}>
          <Funnel />
        </span>
      )}
    </div>
  );
}

/** The filter pill on the link into Airtable. Make cuts a long name short with an ellipsis. */
export function FilterPill() {
  return (
    <div
      data-make-filter
      title={`Filter: ${AIRTABLE_FILTER_NAME}`}
      className="flex max-w-full items-center gap-2 rounded-full bg-white px-3"
      style={{ height: 26, boxShadow: '0 1px 4px rgba(0,0,0,.12)', fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif' }}
    >
      <span className="min-w-0 truncate" style={{ fontSize: 12, color: INK, maxWidth: 132 }}>{AIRTABLE_FILTER_NAME}</span>
      <Funnel />
    </div>
  );
}
