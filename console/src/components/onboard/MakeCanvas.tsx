'use client';
// The two modules as Make draws them on the scenario canvas, above the panels they open.
//
// Drawn from a screenshot of the master scenario (Xander, 2026-11-18), at the screenshot's own
// pixel scale: the viewBox below uses its coordinates, so every size and gap is the measured one.
// What Make draws, and this copies:
//   - a large filled circle per module, in the app's colour, on a white ring;
//   - a half-circle connector stub either side in a lighter tint, the last one carrying a "+";
//   - dotted links between modules, with a funnel: a white pill naming the filter when there is
//     one (the dropped-call filter into Airtable), a bare grey funnel when there isn't;
//   - the name in bold with a grey id badge beside it, and a second line under it: the action for
//     Airtable, a POST pill and the path for HTTP.
//
// The Airtable mark is drawn, not vendored: vendor/simple-icons-16.36.0 has only the six social
// marks the client sites use. It traces the white mark in the screenshot (lid, left flap, right
// face). Every colour is a literal sampled from the screenshot, like the panels below it.

import type { MakeModule } from '@/lib/make-modules';
import { AIRTABLE_FILTER_NAME } from '@/lib/make-modules';

const CANVAS_BG = '#f5f5f5';
const INK = '#333333';
const INK_2 = '#555555';
const BADGE_BG = '#dbdbdb';
const POST_BG = '#d9f4f7';
const POST_INK = '#316c73';
const FUNNEL = '#4a4a4a';

/** Module circle radius and the white ring around it, in screenshot pixels. */
const R = 66;
const RING = 71;
const STUB_R = 22;
const STUB_DX = 71;
const CY = 318;
/** The two module centres, as in the screenshot. */
const X_AIRTABLE = 194;
const X_HTTP = 540;

/** Dots on a link: 13px across, 21px apart, coloured along a gradient. */
function Dots({ from, to, colors, fadeIn = false }: { from: number; to: number; colors: [string, string]; fadeIn?: boolean }) {
  const xs: number[] = [];
  for (let x = from; x <= to; x += 21) xs.push(x);
  const mix = (t: number) => {
    const a = colors[0].match(/\w\w/g)!.map((h) => parseInt(h, 16));
    const b = colors[1].match(/\w\w/g)!.map((h) => parseInt(h, 16));
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  };
  return (
    <>
      {xs.map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={CY}
          r={6.5}
          fill={mix(xs.length > 1 ? i / (xs.length - 1) : 0)}
          opacity={fadeIn ? Math.min(1, 0.3 + i * 0.25) : 1}
        />
      ))}
    </>
  );
}

/** Make's funnel: an outline when no filter is set, the same shape inside a named pill. */
function Funnel({ x, y, color = FUNNEL }: { x: number; y: number; color?: string }) {
  return (
    <path
      d={`M${x - 5.5} ${y - 5.5} h11 l-4.2 5.4 v5.1 l-2.6 1.4 v-6.5 z`}
      fill="none"
      stroke={color}
      strokeWidth={1.3}
      strokeLinejoin="round"
    />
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

/** Name widths at 14px semibold, measured from the screenshot; the badge sits 9px after. */
const NAME_WIDTH: Record<string, number> = { Airtable: 55, HTTP: 39 };

function Module({ mod, cx, addStub }: { mod: MakeModule; cx: number; addStub: boolean }) {
  const nameW = NAME_WIDTH[mod.title] ?? mod.title.length * 7.4;
  const id = String(mod.number);
  const badgeW = 10 + id.length * 7;
  const badgeX = cx + nameW / 2 + 9;
  const methodW = mod.canvas.method ? mod.canvas.method.length * 6.6 + 12 : 0;
  const labelW = mod.canvas.label.length * 5.6;
  const rowW = methodW ? methodW + 5 + labelW : labelW;
  const rowX = cx - rowW / 2;

  return (
    <g>
      {/* stubs, then the white ring over their inner halves, then the circle */}
      <circle cx={cx - STUB_DX} cy={CY} r={STUB_R} fill={mod.stub} />
      <circle cx={cx + STUB_DX} cy={CY} r={STUB_R} fill={mod.stub} />
      {addStub && (
        <path
          d={`M${cx + STUB_DX + 9} ${CY - 6.5} v13 M${cx + STUB_DX + 2.5} ${CY} h13`}
          stroke="#fff"
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
      <circle cx={cx} cy={CY} r={RING} fill="#fff" />
      <circle cx={cx} cy={CY} r={R} fill={mod.accent} filter="url(#make-module-shadow)" />
      <g transform={`translate(${cx} ${CY})`}>
        {mod.app === 'airtable' ? <AirtableMark /> : <HttpMark cutout={mod.accent} />}
      </g>

      {/* name + id badge */}
      <text x={cx} y={427} textAnchor="middle" fontSize={14} fontWeight={600} fill={INK}>{mod.title}</text>
      <rect x={badgeX} y={413} width={badgeW} height={18} rx={3} fill={BADGE_BG} />
      <text x={badgeX + badgeW / 2} y={426} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={INK}>{id}</text>

      {/* second line: the action, or the method pill and path */}
      {mod.canvas.method ? (
        <>
          <rect x={rowX} y={438} width={methodW} height={15} rx={7.5} fill={POST_BG} />
          <text x={rowX + methodW / 2} y={449} textAnchor="middle" fontSize={9} fontWeight={700} letterSpacing={0.4} fill={POST_INK}>
            {mod.canvas.method}
          </text>
          <text x={rowX + methodW + 5} y={450} fontSize={12.5} fill={INK_2}>{mod.canvas.label}</text>
        </>
      ) : (
        <text x={cx} y={452} textAnchor="middle" fontSize={12.5} fill={INK_2}>{mod.canvas.label}</text>
      )}
    </g>
  );
}

/** The filter pill on the link into Airtable. Make cuts a long name short with an ellipsis. */
function FilterPill({ right }: { right: number }) {
  const w = 182;
  const x = right - w;
  const shown = AIRTABLE_FILTER_NAME.length > 22 ? `${AIRTABLE_FILTER_NAME.slice(0, 21).trimEnd()}…` : AIRTABLE_FILTER_NAME;
  return (
    <g>
      <title>{`Filter: ${AIRTABLE_FILTER_NAME}`}</title>
      <rect x={x} y={273} width={w} height={28} rx={14} fill="#fff" filter="url(#make-pill-shadow)" />
      <text x={x + 13} y={291.5} fontSize={12.5} fill={INK}>{shown}</text>
      <Funnel x={right - 21} y={286.5} />
    </g>
  );
}

export default function MakeCanvas({ modules }: { modules: MakeModule[] }) {
  const [airtable, http] = modules;
  return (
    <div className="overflow-hidden rounded-[10px] border" style={{ background: CANVAS_BG, borderColor: '#e2e2e2' }}>
      <svg
        viewBox="-90 246 760 222"
        role="img"
        aria-label={`Make scenario: ${airtable.title} ${airtable.number}, ${airtable.canvas.label}, then ${http.title} ${http.number}, ${http.canvas.method ?? ''} ${http.canvas.label}`}
        className="mx-auto block h-auto w-full max-w-[760px]"
        style={{ fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif' }}
      >
        <defs>
          <filter id="make-module-shadow" x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx={0} dy={3} stdDeviation={4} floodColor="#000" floodOpacity={0.14} />
          </filter>
          <filter id="make-pill-shadow" x="-10%" y="-40%" width="120%" height="200%">
            <feDropShadow dx={0} dy={1} stdDeviation={2} floodColor="#000" floodOpacity={0.12} />
          </filter>
        </defs>

        {/* the link in from the webhook, carrying the dropped-call filter */}
        <Dots from={-74} to={X_AIRTABLE - STUB_DX - STUB_R - 14} colors={['#8dcee9', '#8dcee9']} fadeIn />
        <FilterPill right={108} />

        {/* Airtable → HTTP: no filter, so Make shows only the bare funnel under the link */}
        <Dots
          from={X_AIRTABLE + STUB_DX + STUB_R + 17}
          to={X_HTTP - STUB_DX - STUB_R - 17}
          colors={['#84d3f8', '#7dc0f0']}
        />
        <Funnel x={(X_AIRTABLE + X_HTTP) / 2} y={348} />

        <Module mod={airtable} cx={X_AIRTABLE} addStub={false} />
        <Module mod={http} cx={X_HTTP} addStub />
      </svg>
    </div>
  );
}
