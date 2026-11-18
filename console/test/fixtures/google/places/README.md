# Places API (New) fixtures: shape recorded, values replaced

These files hold the **shape** of real Places API (New) responses, recorded on 2026-11-18. **Every value Google publishes has been replaced** with a made-up one. Google's terms let only place IDs be stored, and a fixture only needs to show how Google answers, never what it said about a real business.

## Kept as recorded
- which fields are present, and which are left out: `place-details-no-phone.shape.json` has no phone key at all;
- array lengths: 10 photos (Places' cap), the number of opening-hours periods and types, one author per photo;
- types and formats:
  - the rating is a number, and the review count is an integer large enough to need separators;
  - the national and international phone formats;
  - the hours lines, with Google's thin and narrow no-break spaces;
  - the website's trailing slash, and the Maps URI's query;
- `{}` for a Text Search that finds nothing;
- `businessStatus` and the booleans.

## Replaced
- names, addresses, phones, websites, hours, types, ratings and counts;
- Maps URIs, photo resource names and sizes, and contributors;
- the place IDs, with made-up `ChIJfixture…` ids;
- the Text Search query itself, recorded as "not kept".

Each file's `_recorded` note gives the date, endpoint, field mask and status. The Place Details files were recorded with `editorialSummary` in the mask. That field was dropped when the report stopped asking for it, so they match today's mask; their `derived` line says so.

## Re-recording
`scripts/record-places-fixtures.mjs` writes this scrubbed form only (`scripts/places-scrub.mjs`); it has no raw mode. The businesses to search for are passed on the command line, so no real business's name is kept in the repo. `test/gbp-report.test.mjs` fails if any original value from the 2026-11-18 recording reappears here, and if a fixture's field mask isn't today's.
