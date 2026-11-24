/**
 * lib/client-scaffold.js — the intake file `npm run new-client` scaffolds.
 *
 * Its own module so a test can read it: scripts/new-client.js runs on import.
 *
 * The plan is a parameter because the scaffold used to hard-code `plan: "starter"`, which now
 * means "with the AI receptionist". A website client needs no `--receptionist` flag and carries no
 * receptionistMode (the plan states there is no receptionist), and a scaffold that said `starter`
 * would have an operator provisioning a number and an agent for a client who bought a website.
 *
 * Enterprise is not scaffolded: it is multi-site, so its intake is written by hand.
 */
import { PLAN_IDS } from '@jdd/schema';

/** Plans `new-client` can scaffold: every plan with exactly one site. */
export const SCAFFOLD_PLANS = PLAN_IDS.filter((p) => p !== 'enterprise');

export function scaffoldIntake(slug, plan = 'starter', now = new Date()) {
  if (!SCAFFOLD_PLANS.includes(plan)) {
    throw new Error(`cannot scaffold plan "${plan}" (expected ${SCAFFOLD_PLANS.join('|')}); enterprise intakes are multi-site and written by hand`);
  }
  return `// Intake for "${slug}" — the data source onboard.js reads + splices.
// Fill in real values; clear _meta.missing_fields as you go. Never invent values.
${plan === 'website' ? '// Website plan: no receptionistMode. The plan states there is no receptionist.\n' : '// receptionistMode is not set here: pass --receptionist forwarded|published to onboard.js.\n'}export const INTAKE = {
  plan: "${plan}",
  siteCount: 1,
  sites: [
    {
      brand: {
        name: "TODO",
        short: "${slug}",
        long: "TODO",
        established: null,
        tagline: "TODO",
        phone: "TODO",
        phoneHref: "tel:+1",
        email: "TODO",
        address: "TODO",
        license: null,
        palette: {
          accent: "#1E6FBF",
          bg: "#FFFFFF",
          bgSoft: "#F0F5FB",
          ink: "#0F1B2D",
          inkSoft: "#4A5568",
          rule: "#CBD5E1",
        },
        typography: {
          fontSans: "-apple-system, BlinkMacSystemFont, sans-serif",
          fontHeading: "-apple-system, BlinkMacSystemFont, sans-serif",
          headingWeight: 700,
          bodyWeight: 400,
        },
      },
      services: { items: [] },
      faq: { items: [] },
      seo: { title: "TODO", description: "TODO", canonical: "https://example.com" },
      _meta: {
        schema_version: "2.1",
        generated_at: "${now.toISOString()}",
        variation: "D",
        is_placeholder: true,
        missing_fields: ["brand.name", "brand.long", "brand.tagline", "brand.phone", "brand.email", "brand.address", "services.items", "faq.items", "seo.title", "seo.description"],
        selectedPlan: "${plan}",
      },
    },
  ],
};
`;
}
