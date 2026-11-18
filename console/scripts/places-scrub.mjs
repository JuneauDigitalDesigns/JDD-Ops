// Turn a Places API (New) response into a test fixture that keeps its SHAPE and none of its values
// (Xander, 2026-11-18: "strip the content"). Google's terms let only place IDs be stored, so a
// fixture may say how Google answers, never what it said about a real business.
//
// Kept, because it is what the tests are about:
//   - which fields are present and which are left out (a listing with no phone has no phone key);
//   - array lengths (10 photos, the number of opening-hours periods and types, one author each);
//   - types and formats: rating a number, the review count an integer big enough for separators,
//     the national and international phone formats, the hours lines with Google's thin spaces and
//     narrow no-break spaces, a website with or without its trailing slash, the Maps URI's query;
//   - enums that carry no business content (businessStatus) and booleans.
// Replaced, every value Google publishes: names, addresses, phones, websites, hours, types, ratings,
// counts, Maps URIs, photo resource names and sizes, contributors, and the place ID itself (a
// made-up but valid-looking ChIJ… id). A field this file does not know is an error, so a new field in
// the mask cannot reach a fixture unscrubbed. Last, every string in the raw response is checked to
// be gone from the result.
//
// Plain ESM, no dependencies: the recorder and the tests both import it.

const KNOWN_PLACE_FIELDS = new Set([
  'id', 'photos', 'formattedAddress', 'types', 'displayName', 'primaryType', 'primaryTypeDisplayName',
  'businessStatus', 'pureServiceAreaBusiness', 'googleMapsUri', 'nationalPhoneNumber',
  'internationalPhoneNumber', 'websiteUri', 'regularOpeningHours', 'rating', 'userRatingCount',
]);
const KNOWN_HOURS_FIELDS = new Set(['openNow', 'periods', 'weekdayDescriptions', 'nextCloseTime']);
const KNOWN_PHOTO_FIELDS = new Set(['name', 'widthPx', 'heightPx', 'authorAttributions', 'flagContentUri', 'googleMapsUri']);
const KNOWN_AUTHOR_FIELDS = new Set(['displayName', 'uri', 'photoUri']);
/** Strings that may survive: enums and language codes say nothing about a business. */
const ALLOWED_STRINGS = new Set(['OPERATIONAL', 'CLOSED_TEMPORARILY', 'CLOSED_PERMANENTLY', 'FUTURE_OPENING', 'BUSINESS_STATUS_UNSPECIFIED', 'en', 'en-US']);

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const NNBSP = ' ';
const THIN = ' ';

/** A made-up place ID with a real one's alphabet and length: ChIJ and 23 more. */
export function fakePlaceId(label) {
  return `ChIJ${`fixture${label.replace(/[^A-Za-z0-9]/g, '')}`.padEnd(23, '0').slice(0, 23)}`;
}

function unknown(obj, known, where) {
  for (const k of Object.keys(obj ?? {})) if (!known.has(k)) throw new Error(`places-scrub: unknown field ${where}${k}; teach places-scrub.mjs to replace it first.`);
}

const fixed = (n) => String(n).padStart(4, '0');

/**
 * One Place Details body, shape kept and values replaced. `n` (1, 2, …) keeps two fixtures' values
 * apart: Fixture Business One at 100 Fixture St, (555) 010-0001, and so on.
 */
export function scrubPlaceDetails(raw, { label, n }) {
  unknown(raw, KNOWN_PLACE_FIELDS, '');
  const id = fakePlaceId(label);
  const word = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five'][n] ?? String(n);
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    switch (k) {
      case 'id': out.id = id; break;
      case 'displayName': out.displayName = { ...v, text: `Fixture Business ${word}` }; break;
      case 'formattedAddress': out.formattedAddress = `${n}00 Fixture St, Testville, NY 1000${n}, USA`; break;
      case 'types': out.types = v.map((_, i) => `fixture_type_${i + 1}`); break;
      case 'primaryType': out.primaryType = 'fixture_type_1'; break;
      case 'primaryTypeDisplayName': out.primaryTypeDisplayName = { ...v, text: 'Fixture Category' }; break;
      case 'businessStatus': out.businessStatus = v; break;
      case 'pureServiceAreaBusiness': out.pureServiceAreaBusiness = v; break;
      case 'googleMapsUri': {
        const query = new URL(v).searchParams.has('g_mp') ? '&g_mp=FIXTURE' : '';
        out.googleMapsUri = `https://maps.google.com/?cid=1000000000000000${fixed(n)}${query}`;
        break;
      }
      case 'nationalPhoneNumber': out.nationalPhoneNumber = `(555) 010-${fixed(n)}`; break;
      case 'internationalPhoneNumber': out.internationalPhoneNumber = `+1 555-010-${fixed(n)}`; break;
      case 'websiteUri': out.websiteUri = `https://fixture-business-${word.toLowerCase()}.example${v.endsWith('/') ? '/' : ''}`; break;
      case 'rating': out.rating = 4 + n / 10; break;
      case 'userRatingCount': out.userRatingCount = 12345 * n; break;
      case 'regularOpeningHours': {
        unknown(v, KNOWN_HOURS_FIELDS, 'regularOpeningHours.');
        out.regularOpeningHours = {};
        for (const [hk, hv] of Object.entries(v)) {
          if (hk === 'openNow') out.regularOpeningHours.openNow = hv;
          else if (hk === 'periods') {
            out.regularOpeningHours.periods = hv.map((p, i) => ({
              open: { day: i % 7, hour: 9, minute: 0 },
              ...(p.close ? { close: { day: i % 7, hour: 17, minute: 0 } } : {}),
            }));
          } else if (hk === 'weekdayDescriptions') {
            out.regularOpeningHours.weekdayDescriptions = hv.map((_, i) => `${DAYS[i % 7]}: 9:00${NNBSP}AM${THIN}–${THIN}5:00${NNBSP}PM`);
          } else if (hk === 'nextCloseTime') out.regularOpeningHours.nextCloseTime = '2026-01-01T22:00:00Z';
        }
        break;
      }
      case 'photos':
        out.photos = v.map((photo, i) => {
          unknown(photo, KNOWN_PHOTO_FIELDS, 'photos[].');
          const p = {};
          for (const pk of Object.keys(photo)) {
            if (pk === 'name') p.name = `places/${id}/photos/fixture-photo-${i + 1}`;
            else if (pk === 'widthPx') p.widthPx = 1200;
            else if (pk === 'heightPx') p.heightPx = 800;
            else if (pk === 'flagContentUri') p.flagContentUri = `https://www.google.com/local/content/rap/report?postId=fixture-${i + 1}`;
            else if (pk === 'googleMapsUri') p.googleMapsUri = `https://www.google.com/maps/place/fixture-${i + 1}`;
            else if (pk === 'authorAttributions') {
              p.authorAttributions = photo.authorAttributions.map((a, j) => {
                unknown(a, KNOWN_AUTHOR_FIELDS, 'photos[].authorAttributions[].');
                const tag = `${i + 1}-${j + 1}`;
                const r = {};
                if ('displayName' in a) r.displayName = `Fixture Contributor ${tag}`;
                if ('uri' in a) r.uri = `https://maps.google.com/maps/contrib/fixture-${tag}`;
                if ('photoUri' in a) r.photoUri = `https://lh3.googleusercontent.com/a/fixture-${tag}`;
                return r;
              });
            }
          }
          return p;
        });
        break;
      default:
        throw new Error(`places-scrub: no rule for ${k}`);
    }
  }
  assertNoRawValues(raw, out);
  return out;
}

/** One Text Search body: each place's ID replaced. `{}` (no listing) stays `{}`. */
export function scrubTextSearch(raw, { label }) {
  if (!raw.places) {
    unknown(raw, new Set(), '');
    return {};
  }
  unknown(raw, new Set(['places']), '');
  const out = {
    places: raw.places.map((p, i) => {
      unknown(p, new Set(['id']), 'places[].');
      return { id: fakePlaceId(i ? `${label}${i}` : label) };
    }),
  };
  assertNoRawValues(raw, out);
  return out;
}

/** Every string in the raw response (bar enums and language codes) must be gone from the result. */
export function assertNoRawValues(raw, scrubbed) {
  const text = JSON.stringify(scrubbed);
  const walk = (v) => {
    if (typeof v === 'string') {
      if (v.length > 2 && !ALLOWED_STRINGS.has(v) && text.includes(v)) throw new Error(`places-scrub: a raw value survived: ${v.slice(0, 40)}`);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(raw);
}
