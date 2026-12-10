'use client';
// ─────────────────────────────────────────────────────────────────────────────
// fitHeading — a short word never sits alone on a heading line, and nothing overflows (2026-12-10).
//
// The text is the client's, so a template can't know how its words fall. Roofing Standard's hero
// set "AC repair and installation in Orlando" as AC repair / and / installation / in Orlando: its
// 664px column (beside the form, at 1440 wide) held "AC repair" but not "AC repair and". Its
// `max-w-[12ch]` cap, tuned to "Expert Roofing, Done Right", did the same in other places, and
// 45 headings across the templates had a cap like it.
//
// <Fit> wraps a heading's contents and does three things:
// 1. Joins each short word (three letters or fewer: and, in, of, the, &, AC) to a neighbour with a
//    no-break space, the neighbour that keeps the joined group shorter (max GROUP_MAX characters).
//    So a line can break only where a short word isn't left alone, at any width, in any font.
//    Not in the Studio editor: there the text is the field being edited, and a no-break space
//    would be saved into it.
// 2. Widens the design's width cap (`ch`, which replaces the heading's own `max-w-[Nch]`) to the
//    longest group when it needs to, so a group never has to overflow it. A character is budgeted
//    1ch: measured in all 16 heading fonts lib/fonts ships, ordinary words run 0.59 to 0.97ch.
// 3. After the page draws, if a group is still wider than the heading's real box (a phone, a column
//    beside a form), shrinks the font just enough, never below MIN_SCALE of the design size, and
//    again when the box resizes. A heading that fits is never touched.
//
// The text-wrap: balance it sets evens the lines out. It is one block <span> inside the heading,
// so the heading keeps its own tag, margins and classes, and `ch` and `em` mean its own font.
// ─────────────────────────────────────────────────────────────────────────────
import {
  Children, cloneElement, isValidElement, useLayoutEffect, useRef,
  type CSSProperties, type ReactElement, type ReactNode, type RefObject,
} from 'react';
import { useEditing } from '@/lib/editable';

/** A word this short (letters and digits counted, not punctuation) is never left alone on a line. */
const SHORT = 3;
/** The longest group, in characters, that joining makes; past it a short word may stand alone. */
export const GROUP_MAX = 18;
/** The smallest a heading shrinks to, as a share of its design size. */
export const MIN_SCALE = 0.7;
const NBSP = ' ';

/** The heading's plain text, read from what it renders: strings, numbers, and the text a child carries. */
export function textOf(node: ReactNode): string {
  let out = '';
  Children.forEach(node, (c) => {
    if (typeof c === 'string' || typeof c === 'number') out += String(c);
    else if (isValidElement<{ text?: unknown; children?: ReactNode }>(c)) {
      out += typeof c.props.text === 'string' ? c.props.text : textOf(c.props.children);
    }
  });
  return out;
}

const isShort = (w: string) => w.replace(/[^\p{L}\p{N}&]/gu, '').length <= SHORT;

/**
 * Where the spaces between words become no-break spaces: the index in `text` of each space to
 * join, and the groups that leaves. Each short word joins the neighbouring group that keeps the
 * result shorter (the next one on a tie, since a short word usually leads its phrase).
 */
export function joinPlan(text: string): { joins: Set<number>; groups: string[] } {
  // Words with the index of the space after each (the gap a join turns into a no-break space).
  const words: { w: string; gapAfter: number }[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    const end = m.index + m[0].length;
    words.push({ w: m[0], gapAfter: end < text.length && /\s/.test(text[end]) ? end : -1 });
  }
  // Groups as runs of word indexes [from, to].
  const group = words.map((_, i) => [i, i]);
  const len = ([a, b]: number[]) => words.slice(a, b + 1).reduce((n, x) => n + x.w.length, 0) + (b - a);
  const find = (i: number) => group.findIndex(([a, b]) => i >= a && i <= b);
  for (let i = 0; i < words.length; i++) {
    if (!isShort(words[i].w)) continue;
    const g = find(i);
    if (group[g][1] > group[g][0]) continue; // already joined to a neighbour
    const left = g > 0 ? [group[g - 1][0], group[g][1]] : null;
    const right = g < group.length - 1 ? [group[g][0], group[g + 1][1]] : null;
    const fits = (r: number[] | null) => r && words[r[0]].gapAfter !== -1 && len(r) <= GROUP_MAX;
    const order = [right, left].filter(fits).sort((a, b) => len(a!) - len(b!));
    const pick = order[0];
    if (!pick) continue;
    if (pick === right) group.splice(g, 2, pick);
    else group.splice(g - 1, 2, pick);
  }
  const joins = new Set<number>();
  for (const [a, b] of group) for (let i = a; i < b; i++) if (words[i].gapAfter !== -1) joins.add(words[i].gapAfter);
  return { joins, groups: group.map(([a, b]) => words.slice(a, b + 1).map((x) => x.w).join(' ')) };
}

/** `node` with the planned spaces turned into no-break spaces, walking it in textOf's order. */
function joinChildren(node: ReactNode, joins: Set<number>, at: { i: number }): ReactNode {
  const swap = (s: string) => {
    let out = '';
    for (let k = 0; k < s.length; k++) out += joins.has(at.i + k) ? NBSP : s[k];
    at.i += s.length;
    return out;
  };
  return Children.map(node, (c) => {
    if (typeof c === 'string') return swap(c);
    if (typeof c === 'number') { at.i += String(c).length; return c; }
    if (!isValidElement<{ text?: unknown; emphasis?: unknown; children?: ReactNode }>(c)) return c;
    const { text, emphasis } = c.props;
    if (typeof text === 'string') {
      // A component that draws `text` itself (a Headline with an emphasised phrase): join its
      // text, and the phrase the same way, so the component still finds the phrase inside it.
      const joined = swap(text);
      const k = typeof emphasis === 'string' && emphasis ? text.indexOf(emphasis) : -1;
      const props: Record<string, unknown> = { text: joined };
      if (k !== -1) props.emphasis = joined.slice(k, k + (emphasis as string).length);
      return cloneElement(c as ReactElement<Record<string, unknown>>, props);
    }
    if (c.props.children == null) return c;
    return cloneElement(c as ReactElement<{ children?: ReactNode }>, undefined, joinChildren(c.props.children, joins, at));
  });
}

/** The span's style: the cap widened to the longest group, and balanced lines. */
export function headingFit(text: string, { ch }: { ch?: number } = {}): CSSProperties {
  const style: CSSProperties = { display: 'block', textWrap: 'balance' };
  const longest = Math.max(0, ...joinPlan(text).groups.map((g) => g.length));
  if (ch) style.maxWidth = `${Math.max(ch, longest + 1)}ch`;
  return style;
}

/** Shrinks the span's font, by the least that fits, while its widest line overflows its box. */
function useShrinkToFit(ref: RefObject<HTMLSpanElement | null>, key: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      el.style.fontSize = '';
      const box = el.clientWidth;
      if (!box || el.scrollWidth <= box + 1) return;
      let lo = MIN_SCALE, hi = 1;
      for (let n = 0; n < 7; n++) {
        const mid = (lo + hi) / 2;
        el.style.fontSize = `${mid}em`;
        if (el.scrollWidth <= el.clientWidth + 1) lo = mid; else hi = mid;
      }
      el.style.fontSize = `${lo}em`;
    };
    fit();
    const ro = new ResizeObserver(() => fit());
    ro.observe(el.parentElement ?? el);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => ro.disconnect();
  }, [ref, key]);
}

/**
 * Wrap a heading's contents: `<h1 className=…><Fit ch={12}>{…}</Fit></h1>`. `ch` is the design's
 * cap (drop the heading's own `max-w-[Nch]`); leave it out when the heading has none. `text` is
 * for a heading whose words aren't in its children.
 */
export function Fit({ ch, text, children }: { ch?: number; text?: string; children: ReactNode }) {
  const editing = useEditing();
  const ref = useRef<HTMLSpanElement>(null);
  const words = text ?? textOf(children);
  useShrinkToFit(ref, words);
  const body = editing ? children : joinChildren(children, joinPlan(words).joins, { i: 0 });
  return (
    <span ref={ref} data-fit="" style={headingFit(words, { ch })}>
      {body}
    </span>
  );
}
