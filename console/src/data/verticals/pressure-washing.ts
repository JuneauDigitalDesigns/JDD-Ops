import type { SiteContent } from '@/data/site';

// Pressure washing, the seventh vertical. Every word here was approved by Xander word for word on
// 2026-11-18 from the mockup canvas (W1 to W65; the shared notes' pressure-washing-approved.md has the
// list). It states nothing about any business: no years, ratings, prices, guarantees, licences or
// insurance, no sample reviews, stats, pillars or job photos. Those come only from the client's own
// onboarding answers, and the sections that show them stay hidden until they do.
export const CONTENT: SiteContent = {
  brand: {
    name:        "Your Pressure Washing Co.",
    short:       "Your Pressure Washing Co.",
    long:        "Your Pressure Washing Company LLC",
    established: null,
    tagline:     "The right pressure for every surface.",
    phone:       "(555) 555-0100",
    phoneHref:   "tel:+15555550100",
    email:       "owner@yourpressurewashingco.com",
    address:     "123 Main St, Your City, ST 00000",
    license:     null,

    // "Fresh Concrete", the default colour preset (palette-presets.ts). presetFor() renders the
    // preset's palette, so this copy only matters to code reading the raw module.
    palette: {
      accent:   "#0B6E8F",
      accent2:  "#C7F25A",
      accentFg: "#FFFFFF",
      bg:       "#F6F7F5",
      bgSoft:   "#EAEDEA",
      ink:      "#172026",
      inkSoft:  "#4E5A61",
      rule:     "#D9DEDB",
    },
    // The Instrument pairing (vertical-language.ts); presetFor() sets it from the language.
    typography: {
      fontSans:          "var(--font-instrument), system-ui, sans-serif",
      fontHeading:       "var(--font-instrument), system-ui, sans-serif",
      headingWeight:     700,
      bodyWeight:        400,
      headingTracking:   "-0.022em",
      headingLineHeight: 1.02,
    },
  },

  nav: [
    { label: "Services", href: "#services" },
    { label: "About",    href: "#about" },
    { label: "FAQ",      href: "#faq" },
    { label: "Contact",  href: "#cta" },
  ],

  announcement: "",

  trust: {
    label: "Why customers choose us",
    logos: [],
  },

  hero: {
    eyebrow:          "Pressure Washing & Soft Washing",
    headline:         "Every Surface, Cleaned Right.",
    headlineEmphasis: "Cleaned Right.",
    sub:              "House washing, roof soft washing, driveways, pavers, pool decks and more. Tell us what needs cleaning and we'll send you a quote.",
    formLabel:        "Tell us what needs cleaning.",
    placeholder:      "Your email address",
    cta:              "Request a Quote",
    secondaryCta:     "Call (555) 555-0100",
    trust:            "",
    badge:            null,
    frictionReducers: [],
    heroBullets:      [],
  },

  about: {
    eyebrow: "About Us",
    title:   "Exterior Cleaning for Homes and Businesses",
    body:    "We clean the outside of homes and businesses: siding, roofs, driveways, pavers, pool decks, decks and fences. Tell us what needs cleaning and where, and we'll take it from there.",
    pillars: [],
    stats:   [],
  },

  services: {
    eyebrow: "What We Clean",
    title:   "Pressure Washing and Soft Washing Services",
    sub:     "Hard surfaces get pressure. Siding, roofs and screens get a soft wash at low pressure. Every service is quoted for your property.",
    items: [
      { n: "01", t: "House Washing",                d: "Soft washing for siding, trim, soffits and eaves, with low pressure and a cleaning solution suited to the surface.", tag: "House" },
      { n: "02", t: "Roof Soft Washing",            d: "Low-pressure cleaning for roof stains and growth, without blasting shingles or tiles.", tag: "Roof" },
      { n: "03", t: "Driveway & Sidewalk Cleaning", d: "Surface cleaning for concrete driveways, sidewalks and walkways.", tag: "Concrete" },
      { n: "04", t: "Paver Cleaning & Sealing",     d: "Cleaning for paver driveways and patios, with sealing available.", tag: "Pavers" },
      { n: "05", t: "Pool Deck & Patio Cleaning",   d: "Cleaning for pool decks, patios, lanais and screened enclosures.", tag: "Patio" },
      { n: "06", t: "Deck & Fence Cleaning",        d: "Cleaning for wood and composite decks and fences, at a pressure the wood can take.", tag: "Wood" },
      { n: "07", t: "Gutter Brightening",           d: "Cleaning of the outside face of gutters, where black streaks build up.", tag: "Gutters" },
      { n: "08", t: "Commercial Pressure Washing",  d: "Storefronts, sidewalks, dumpster pads and building exteriors for businesses.", tag: "Commercial" },
    ],
  },

  work: {
    eyebrow:  "Our Work",
    title:    "Before and After",
    sub:      "",
    hidden:   true,
    projects: [],
  },

  testimonials: {
    eyebrow: "Customer Reviews",
    title:   "What Our Customers Say",
    items:   [],
  },

  faq: {
    eyebrow: "Questions",
    title:   "Frequently Asked Questions",
    sub:     "What to know before you book.",
    items: [
      { q: "What's the difference between pressure washing and soft washing?", a: "Pressure washing uses a high-pressure stream of water, which suits hard surfaces like concrete and pavers. Soft washing uses low pressure and a cleaning solution, for surfaces high pressure can damage, like siding, roofs and screens." },
      { q: "How do I get ready for my appointment?", a: "Close windows and doors, move cars off the driveway, and move anything you'd like kept dry away from the areas being cleaned." },
      { q: "How often should I have my house washed?", a: "It depends on shade, moisture and nearby trees. Many homeowners have it done once a year." },
      { q: "How do I get a quote?", a: "Call us, or send the form with what needs cleaning and your address, and we'll get back to you with a quote." },
    ],
  },

  finalCta: {
    eyebrow:          "Ready When You Are",
    headline:         "Get a Quote for Your Property",
    headlineEmphasis: null,
    sub:              "Tell us what needs cleaning and where. We'll get back to you with a quote.",
    cta:              "Request a Quote",
    secondary:        "Call (555) 555-0100",
    frictionReducers: [],
  },

  footer: {
    blurb: "Pressure washing and soft washing for homes and businesses: house washing, roofs, driveways, pavers, pool decks, decks and fences.",
    cols: [
      { h: "Services", links: [
        { label: "House Washing",                href: "#services" },
        { label: "Roof Soft Washing",            href: "#services" },
        { label: "Driveway & Sidewalk Cleaning", href: "#services" },
        { label: "Paver Cleaning & Sealing",     href: "#services" },
      ]},
      { h: "Company", links: [
        { label: "About Us", href: "#about" },
        { label: "FAQ",      href: "#faq" },
        { label: "Contact",  href: "#cta" },
      ]},
    ],
    social: [],
    legalLinks: [
      { label: "Privacy Policy",   href: "#" },
      { label: "Terms of Service", href: "#" },
    ],
    legal: "© 2026 Your Pressure Washing Company LLC. All rights reserved.",
  },

  seo: {
    title:           "Your Pressure Washing Company | Pressure Washing & Soft Washing",
    description:     "Pressure washing and soft washing for homes and businesses: house washing, roof cleaning, driveways, pavers, pool decks, decks and fences.",
    canonical:       "", // never a sample: lib/placeholderCanonical.ts
    facebookPixelId: null,
  },

  extensions: {
    trustBadges: null,
    reviewBadge: null,
    contactDetails: {
      address: "123 Main St, Your City, ST 00000",
      mapsUrl: null,
    },
    hours:      null,
    bookingUrl: null,
    portalUrl:  null,
  },

  images: {
    hero: {
      portrait: "https://picsum.photos/seed/pressure-washing-hero/1600/900",
      slides: [
        { url: "https://picsum.photos/seed/pressure-washing-hero-1/1600/900", alt: "A house being soft washed" },
        { url: "https://picsum.photos/seed/pressure-washing-hero-2/1600/900", alt: "A driveway half cleaned" },
      ],
    },
    about:        { feature: "https://picsum.photos/seed/pressure-washing-about/900/600" },
    testimonials: {},
    footer:       {},
  },

  _meta: {
    schema_version: "2.1",
    generated_at:   "2026-11-18T00:00:00Z",
    variation:      "D",
    is_placeholder: true,
    missing_fields: ["brand.name", "brand.phone", "brand.email", "brand.address", "seo.canonical"],
    selectedPlan: "growth",
  },
};
