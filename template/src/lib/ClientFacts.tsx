'use client';
// The client's own facts that every template shows (Xander, 2026-12-22, approving the shorter
// onboarding form: "offers, seasonal programs and travel distance on every template", and the
// response time "next to your call button"). Before this only the lawn and detailing templates drew
// some of them, and nothing drew the response time, so clients typed answers no page ever used.
//
//   <OfferRibbon />     the hero's first line: the current offer, in the client's words
//   <ResponseTime />    under the hero's call button: how fast they respond, in the client's words
//   <TravelDistance />  in the areas section: "We travel up to 25 miles."
//   <SeasonList />      at the end of the services section: the seasonal programs
//
// Each draws nothing without the client's own answer: never a sample, never a default. Two templates
// keep the wording they already had for one of these (Detail and Wash the miles, Garden the season
// rail), so a page never says the same thing twice.
//
// No drawn graphics: the clock is the icon set's. Every colour is a palette token; `tone` is the
// ground it sits on.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/client-facts.test.mjs).
import { Clock } from '@phosphor-icons/react';
import type { SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

type Tone = 'onInk' | 'onLight';
type Props = { content: SiteContent; className?: string };

export const CLIENT_FACT_WORDS = {
  travelBefore: 'We travel up to',
  travelAfter: 'miles.',
  /** The onboarding form's own name for them. */
  seasons: 'Seasonal programs',
} as const;

const strong = (tone: Tone) => (tone === 'onInk' ? 'text-onInk' : 'text-ink');
const soft = (tone: Tone) => (tone === 'onInk' ? 'text-onInkSoft' : 'text-inkSoft');

/** The current offer. `className` gives the template's own corner and spacing. */
export function OfferRibbon({ content, className = '' }: Props) {
  const offer = content.extensions.offerBadge?.trim();
  if (!offer) return null;
  return (
    <p data-client-offer="" className={`w-fit max-w-full bg-accent px-3.5 py-[7px] text-[14px] font-bold leading-[1.25] text-accentFg ${className}`}>
      <E p="extensions.offerBadge">{offer}</E>
    </p>
  );
}

/** How fast they respond, exactly as they put it. */
export function ResponseTime({ content, tone, className = '' }: Props & { tone: Tone }) {
  const response = content.extensions.responseTime?.trim();
  if (!response) return null;
  return (
    <p data-client-response="" className={`flex w-fit max-w-full items-start gap-2 text-[15px] font-semibold leading-[1.35] ${strong(tone)} ${className}`}>
      <Clock size={18} weight="bold" className="mt-px shrink-0" aria-hidden="true" />
      <span className="min-w-0"><E p="extensions.responseTime">{response}</E></span>
    </p>
  );
}

/** How far they travel. The form takes a whole number; anything else is left off, not guessed at. */
export function TravelDistance({ content, className = '' }: Props) {
  const miles = content.extensions.serviceRadiusMiles?.trim() ?? '';
  if (!/^\d+$/.test(miles) || Number(miles) === 0) return null;
  return (
    <p data-client-travel="" className={`text-[17px] font-semibold leading-[1.5] text-ink ${className}`}>
      {CLIENT_FACT_WORDS.travelBefore} <E p="extensions.serviceRadiusMiles">{miles}</E> {CLIENT_FACT_WORDS.travelAfter}
    </p>
  );
}

/** The seasonal programs: the season, then what they do in it. */
export function SeasonList({ content, tone = 'onLight', className = '', wrap }: Props & { tone?: Tone; wrap?: string }) {
  const seasons = (content.about.seasons ?? [])
    .map((s, i) => ({ ...s, i }))
    .filter((s) => s.body?.trim());
  if (!seasons.length) return null;
  const rule = tone === 'onInk' ? 'border-ruleInk' : 'border-rule';
  const list = (
    <div data-client-seasons="" className={`border-t pt-6 text-left ${rule} ${className}`}>
      <h3 className={`font-heading text-[20px] font-bold leading-[1.2] ${strong(tone)}`}>{CLIENT_FACT_WORDS.seasons}</h3>
      <ul className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {seasons.map((s) => (
          <li key={s.key} className="min-w-0">
            <span className={`block text-[15px] font-bold leading-[1.3] ${strong(tone)}`}><E p={`about.seasons.${s.i}.label`}>{s.label}</E></span>
            <span className={`mt-1 block first-letter:uppercase text-[15px] leading-[1.5] ${soft(tone)}`}><E p={`about.seasons.${s.i}.body`}>{s.body}</E></span>
          </li>
        ))}
      </ul>
    </div>
  );
  return wrap === undefined ? list : <div className={wrap}>{list}</div>;
}
