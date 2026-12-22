/**
 * What the client told us, as the receptionist's prompt generator receives it.
 *
 * Pure and exported so the suite can assert what a new client's agent is given. Until 2026-12-22 a
 * service reached it as a name, a card description and a tag, so everything the client typed about
 * the service itself (what's included, the jobs it handles, the brands) was on the website and
 * unknown to the agent answering the phone.
 *
 * Two answers are left out on purpose:
 *  - a "starting at" price: the agent never quotes one;
 *  - the current offer: an offer ends, and a prompt stays as written until someone regenerates it.
 */

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const list = (v) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);

/** The object without its empty answers, so the generator never sees a blank it might fill. */
function given(o) {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v && !(Array.isArray(v) && v.length === 0)));
}

export function agentContextFor(content) {
  const x = content.extensions ?? {};
  return {
    business: {
      name: content.brand.name,
      short: content.brand.short,
      phone: content.brand.phone,
      email: content.brand.email,
      address: content.brand.address,
      license: content.brand.license,
      tagline: content.brand.tagline,
      ...given({ insured: x.insured === true, owner: text(x.ownerName) }),
    },
    // Optional persona name; if null the generator picks one and uses it consistently.
    agentName: x.agentName ?? null,
    // Optional list of towns served; if null the generator falls back to the city + "surrounding area".
    serviceArea: x.serviceArea ?? null,
    services: (content.services?.items ?? []).map((s) => ({
      name: s.t,
      description: s.d,
      tag: s.tag,
      ...given({
        included: list(s.included),
        typicalJobs: list(s.typicalJobs),
        typicalVisit: list(s.typicalVisit),
        usualLength: text(s.duration),
        whatAffectsPrice: list(s.priceFactors),
        brands: list(s.brands),
        towns: list(s.areas),
      }),
    })),
    faq: content.faq?.items ?? [],
    about: content.about?.body ?? '',
    pillars: (content.about?.pillars ?? []).map((p) => ({ title: p.t, detail: p.d })),
    trustBadges: x.trustBadges ?? [],
    // Hours are for answering "what are your hours?" ONLY — never for offering appointments.
    hours: x.hours ?? null,
    ...given({
      ownerStory: list(content.about?.story),
      brandsCarried: list(x.brandsCarried),
      seasonalPrograms: (content.about?.seasons ?? []).map((s) => ({ season: s.label, program: s.body })),
      usualResponse: text(x.responseTime),
      travelMiles: text(x.serviceRadiusMiles),
    }),
  };
}
