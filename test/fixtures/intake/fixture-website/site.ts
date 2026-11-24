/**
 * A single-site WEBSITE-plan intake, for recording dry-run output only.
 *
 * `plan: 'website'` is the website-only plan (shown as "Starter", $97 a month, decided 2026-11-24).
 * The plan itself states that there is no receptionist, so this intake carries NO receptionistMode
 * and is recorded WITHOUT a --receptionist flag. That is the difference from fixture-starter, whose
 * `--receptionist declined` recording was the old way to get a website-only client.
 *
 * Lives under test/fixtures/ rather than clients/ for the same reason as the other fixture
 * intakes: a dry run needs no client directory, and recordings captured against a real client
 * folder churn whenever that client's .env.local changes.
 *
 * NO TYPE ANNOTATIONS. loadIntake strips a fixed set of TS forms with plain regexes that also
 * do not know what a comment is, so this header describes the stripped syntax without quoting
 * it - see fixture-enterprise/site.ts, where quoting it broke the import twice.
 */

export const INTAKE = {
  plan: 'website',
  // No owner text alerts: the website plan has none (D9), and there is no clone to brief anyone.
  smsAlerts: null,
  sites: [
    {
      brand: {
        name: 'Fixture Electric LLC',
        short: 'fel',
        long: 'Fixture Electric, LLC',
        established: '2016',
        tagline: 'Licensed, insured, on time',
        phone: '(321) 555-0420',
        phoneHref: 'tel:+13215550420',
        email: 'owner@fixtureelectric.example.com',
        address: '42 Dynamo Ave, Kissimmee, FL 34741',
        license: 'EC13008000',
        palette: {
          accent: '#b45309',
          bg: '#ffffff',
          bgSoft: '#fafaf9',
          ink: '#1c1917',
          inkSoft: '#57534e',
          rule: '#e7e5e4',
        },
        typography: {
          fontSans: 'Inter',
          fontHeading: 'Inter',
          headingWeight: 700,
          bodyWeight: 400,
        },
      },
      nav: [{ label: 'Services', href: '/services' }],
      announcement: null,
      trust: { label: 'Trusted by', logos: [] },
      services: {
        eyebrow: 'What we do',
        title: 'Residential electrical',
        sub: 'Panels, rewires, EV chargers',
        items: [{ n: '01', t: 'Panel upgrades', d: '100A to 200A service upgrades.', tag: 'Install' }],
      },
      faq: {
        eyebrow: 'Questions',
        title: 'Common questions',
        sub: 'The ones we get most',
        items: [{ q: 'Do you pull permits?', a: 'Always.' }],
      },
      seo: { title: null, description: null, canonical: null, facebookPixelId: null },
      _meta: {
        schema_version: '2.1',
        variation: 'D',
        is_placeholder: false,
        missing_fields: [],
        selectedPlan: 'website',
      },
    },
  ],
};
