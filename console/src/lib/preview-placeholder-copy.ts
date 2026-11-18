/**
 * Placeholder copy for a lead's mock service page in the Sales tool's site preview: option B,
 * B1 to B50, approved word for word by Xander on 2026-11-15 (preview-placeholder-copy-B.md in the
 * shared notes). Don't reword any of it without his sign-off.
 *
 * One set per trade, used for every service of that trade, and only for a block the lead has
 * nothing for. It describes the trade's work in general, never the business: no numbers,
 * guarantees, licences, years, prices, response times or availability.
 *
 * Preview-only. Only the preview's builder reads it; nothing that saves, exports or carries over a
 * lead does (test/preview-placeholder-copy.test.mjs). The block headings are the templates' own.
 *
 * CLIENT-SAFE.
 */
import type { LeadTradeVertical } from './leadTypes';

export interface PlaceholderCopy {
  /** "About {service}". */
  about: string;
  /** "What's included": item and the line under it. */
  included: { t: string; note: string }[];
  /** "Signs it's time to call": item and the line under it. */
  signs: { t: string; note: string }[];
  /** "What to expect". */
  expect: string[];
}

export const PREVIEW_PLACEHOLDER_COPY: Record<LeadTradeVertical, PlaceholderCopy> = {
  hvac: {
    about: 'Heating and cooling systems wear with use, and small changes in how they run often come before bigger problems. A visit looks at how the system is running, what has changed, and what it needs next.', // B1
    included: [
      { t: 'A look at the whole system', note: 'Indoor and outdoor parts, airflow and controls.' }, // B2
      { t: 'A plain explanation', note: 'What was found, and the options for fixing it.' }, // B3
      { t: 'A tidy finish', note: 'The work area left as it was found.' }, // B4
    ],
    signs: [
      { t: 'Rooms that never reach the set temperature', note: 'Often airflow, or a part that has worn.' }, // B5
      { t: 'New noises when the system runs', note: 'Rattling, grinding or squealing is worth a look.' }, // B6
      { t: 'Bills rising with no change in use', note: 'A system working harder than it should.' }, // B7
    ],
    expect: [
      'The visit starts with what has been noticed at home.', // B8
      'The system is checked, and what was found is explained before any work.', // B9
      'Work goes ahead only once it is agreed.', // B10
    ],
  },
  plumbing: {
    about: 'Most plumbing problems start small: a slow drain, a drip, a change in water pressure. A visit finds the cause, not just the symptom, and explains what it will take to put it right.', // B11
    included: [
      { t: 'Finding the cause', note: 'Not just the symptom that showed it.' }, // B12
      { t: 'A plain explanation', note: 'What was found, and the options for fixing it.' }, // B13
      { t: 'A tidy finish', note: 'The work area left as it was found.' }, // B14
    ],
    signs: [
      { t: 'Drains that are slow or keep backing up', note: 'Often a blockage further down the line.' }, // B15
      { t: 'Low or changing water pressure', note: 'Worth checking before it gets worse.' }, // B16
      { t: 'Damp patches, drips or a running toilet', note: 'Small leaks waste water and can spread.' }, // B17
    ],
    expect: [
      'The visit starts with what has been noticed at home.', // B18
      'The cause is found, and the fix is explained before any work.', // B19
      'Work goes ahead only once it is agreed.', // B20
    ],
  },
  roofing: {
    about: 'A roof is easy to forget until something shows inside. A visit looks at the roof and what is under it, and explains what it needs now and what can wait.', // B21
    included: [
      { t: 'A look at the whole roof', note: 'Covering, flashing, gutters and what shows inside.' }, // B22
      { t: 'A plain explanation', note: 'What was found, and the options for fixing it.' }, // B23
      { t: 'A tidy finish', note: 'Debris cleared from the property.' }, // B24
    ],
    signs: [
      { t: 'Stains on ceilings or walls', note: 'Often a leak that started higher up.' }, // B25
      { t: 'Missing, lifted or damaged pieces', note: 'Worth a look after high wind or a storm.' }, // B26
      { t: 'Granules or debris in the gutters', note: 'A covering wearing out.' }, // B27
    ],
    expect: [
      'The visit starts with what has been noticed at home.', // B28
      'The roof is checked, and what was found is explained before any work.', // B29
      'Work goes ahead only once it is agreed.', // B30
    ],
  },
  'lawn-care': {
    about: 'A healthy lawn comes from regular care through the seasons. Each visit looks at how the lawn is doing and what it needs next.', // B31
    included: [
      { t: 'Care that suits the season', note: 'What the lawn needs at this time of year.' }, // B32
      { t: 'A look at the whole yard', note: 'Lawn, edges and beds.' }, // B33
      { t: 'A tidy finish', note: 'Clippings and debris cleared away.' }, // B34
    ],
    signs: [
      { t: 'Thin or patchy grass', note: 'Often soil, shade or watering.' }, // B35
      { t: 'Weeds taking over', note: 'Easier to manage early.' }, // B36
      { t: 'Overgrown edges and beds', note: 'A yard that has got away from you.' }, // B37
    ],
    expect: [
      'The first visit starts with a walk round the yard.', // B38
      'The work is agreed before it starts.', // B39
      'Each visit follows the same plan.', // B40
    ],
  },
  'car-detailing': {
    about: 'Detailing goes past a wash: the paint, the wheels and the inside each get their own care. A visit starts with a look at the car and what it needs.', // B41
    included: [
      { t: 'Care for the outside', note: 'Paint, glass, wheels and trim.' }, // B42
      { t: 'Care for the inside', note: 'Seats, carpets and surfaces.' }, // B43
      { t: 'A walk round at the end', note: 'The finished car is checked together.' }, // B44
    ],
    signs: [
      { t: 'Paint that looks dull or feels rough', note: 'Built up dirt the wash leaves behind.' }, // B45
      { t: 'Stains or smells inside', note: 'Easier to lift before they set.' }, // B46
      { t: 'Getting ready to sell', note: 'A cleaner car shows better.' }, // B47
    ],
    expect: [
      'The visit starts with a look at the car together.', // B48
      'The work is agreed before it starts.', // B49
      'The finished car is checked together at the end.', // B50
    ],
  },
  // Pressure washing: W51 to W60, approved word for word by Xander on 2026-11-18.
  'pressure-washing': {
    about: 'Pressure washing and soft washing clean different surfaces in different ways: concrete and pavers take pressure, siding and roofs need a soft wash at low pressure. A visit starts with a look at what needs cleaning.', // W51
    included: [
      { t: 'A look at every surface first', note: "What it's made of and how it should be cleaned." }, // W52
      { t: 'The right method for each surface', note: 'Pressure for concrete, a soft wash for siding and roofs.' }, // W53
      { t: 'A rinse and a walk round', note: 'The finished areas are checked together.' }, // W54
    ],
    signs: [
      { t: 'Green or black streaks on siding or the roof', note: 'Usually mildew or algae.' }, // W55
      { t: 'A driveway or patio gone dark', note: 'Dirt and mildew build up over time.' }, // W56
      { t: 'Getting ready to sell or paint', note: 'A clean surface shows better.' }, // W57
    ],
    expect: [
      'The visit starts with a look at what needs cleaning.', // W58
      'The work is agreed before it starts.', // W59
      'The finished areas are checked together at the end.', // W60
    ],
  },
};
