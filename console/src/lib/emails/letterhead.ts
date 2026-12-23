/**
 * The Letterhead email look, for the three client emails the console sends itself.
 *
 * A copy of the agency's (`app/lib/email-tokens.ts`, `email-parts.ts` and `email-template.ts` in
 * juneau-digital-designs), which sends every other JDD email. The two repos share no email code, so
 * a change to the look belongs in both. The logo files are the agency's, served from its site.
 *
 * Build bodies from these parts rather than inline styles: the classes are what turn the text light
 * when an app shows the email in dark mode. Every argument is HTML, so escape anything typed.
 */
const EMAIL = {
  canvas: "#FAF8D3", // cream, the whole page
  ink: "#191613", // text
  fg2: "#56514A", // secondary copy, 7.3:1 on the cream
  fg3: "#56514A", // the footer
  accent2: "#D05130", // orange: the top rule, and the button
  onAccent2: "#FFFFFF",
  rule: "#6E8898", // slate rules
} as const;

const EMAIL_DARK = {
  canvas: "#191613",
  ink: "#F6F3E4",
  muted: "#C4BEB1",
  rule: "#4A443D",
} as const;

const FONT = "'Plus Jakarta Sans','Helvetica Neue',Helvetica,Arial,sans-serif";
const EMAIL_FONT_IMPORT =
  "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700&display=swap";

function type(size: number, weight: 400 | 700, color: string, lineHeight = 1.6): string {
  return `font-family:${FONT};font-size:${size}px;font-weight:${weight};color:${color};line-height:${lineHeight};`;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const table = (attrs: string, rows: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${attrs}>${rows}</table>`;

export function paragraph(html: string): string {
  return `<p class="t" style="margin:0 0 20px;${type(16, 400, EMAIL.ink)}">${html}</p>`;
}

/** Quieter copy, for a closing line. */
export function small(html: string): string {
  return `<p class="m" style="margin:0 0 16px;${type(15, 400, EMAIL.fg2)}">${html}</p>`;
}

/** The orange button. Outlook for Windows takes its padding from the cell's `mso-padding-alt`. */
export function button(href: string, label: string): string {
  return table(
    `style="margin:0 0 20px;border-collapse:separate;"`,
    `<tr><td class="b1" bgcolor="${EMAIL.accent2}" style="background:${EMAIL.accent2};border:2px solid ${EMAIL.accent2};border-radius:6px;mso-padding-alt:12px 24px;"><a href="${href}" class="b1-t" style="display:inline-block;padding:12px 24px;${type(19, 700, EMAIL.onAccent2, 1.25)}text-decoration:none;">${label}</a></td></tr>`,
  );
}

/** Something someone wrote, between slate rules, with its line breaks kept. */
export function quote(html: string): string {
  return table(
    `width="100%" style="margin:0 0 24px;"`,
    `<tr><td class="t ln" style="border-top:1px solid ${EMAIL.rule};border-bottom:1px solid ${EMAIL.rule};padding:16px 0;${type(16, 400, EMAIL.ink)}white-space:pre-wrap;word-break:break-word;">${html}</td></tr>`,
  );
}

/**
 * Hosted on `www`: the bare domain redirects, and some mail apps don't follow a redirect for a
 * picture. PNG because Outlook for Windows can't show WebP. Each logo sits on its own solid
 * background, so an app that flips the page's colours can't leave dark letters on a dark page.
 */
const LOGO = "https://www.juneaudigitaldesigns.com/email/wordmark";

function logo(kind: "light" | "dark"): string {
  const dark = kind === "dark";
  const [w, h] = LOGO_SIZE;
  return `<img class="${dark ? "lgd" : "lgl"} t" src="${LOGO}-${kind}.png" width="${w}" height="${h}" alt="Juneau Digital Designs" style="display:${dark ? "none" : "block"};${dark ? "mso-hide:all;" : ""}border:0;width:${w}px;height:${h}px;${type(18, 700, EMAIL.ink, 1.3)}" />`;
}

/** The shown size: half the file's, so it stays sharp on a phone. */
const LOGO_SIZE = [236, 54] as const;

const darkCss = `
      .bg { background: ${EMAIL_DARK.canvas} !important; }
      .t { color: ${EMAIL_DARK.ink} !important; }
      .m { color: ${EMAIL_DARK.muted} !important; }
      .ln { border-color: ${EMAIL_DARK.rule} !important; }
      .lgl { display: none !important; }
      .lgd { display: block !important; }`;

/** The shell: a cream page, the wordmark, an orange rule, the title, the body and a plain footer. */
export function brandedEmailHtml({ title, body }: { title: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>${title}</title>
  <link rel="stylesheet" href="${EMAIL_FONT_IMPORT}" />
  <!--[if mso]><style>* { font-family: Arial, sans-serif !important; }</style><![endif]-->
  <style>
    :root { color-scheme: light dark; }
    @media (max-width: 480px) {
      .px { padding-left: 20px !important; padding-right: 20px !important; }
      .pad0 { padding-left: 0 !important; padding-right: 0 !important; }
      .lg { padding-left: 10px !important; }
      h1 { font-size: 26px !important; }
    }
    @media (prefers-color-scheme: dark) {${darkCss}
    }
  </style>
</head>
<body class="bg" bgcolor="${EMAIL.canvas}" style="margin:0;padding:0;background:${EMAIL.canvas};">
  <table role="presentation" class="bg" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="${EMAIL.canvas}" style="background:${EMAIL.canvas};">
    <tr>
      <td align="center" class="pad0" style="padding:28px 16px 36px;">
        <!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px;">

          <!-- Header -->
          <tr>
            <td class="lg" align="left" style="padding:0 0 14px 14px;">${logo("light")}<!--[if !mso]><!-->${logo("dark")}<!--<![endif]--></td>
          </tr>
          <tr>
            <td class="px" style="padding:0 24px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td height="4" bgcolor="${EMAIL.accent2}" style="background:${EMAIL.accent2};height:4px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td class="px" align="left" style="padding:32px 24px 8px;">
              <h1 class="t" style="margin:0 0 20px;${type(28, 700, EMAIL.ink, 1.22)}letter-spacing:-0.3px;">${title}</h1>
              <div class="t" style="${type(16, 400, EMAIL.ink)}">
                ${body}
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="px" align="left" style="padding:24px 24px 0;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"><tr><td class="ln t" style="border-top:1px solid ${EMAIL.rule};padding-top:16px;${type(14, 700, EMAIL.ink, 1.5)}">
                Juneau Digital Designs LLC<br />
                <span class="m" style="font-weight:400;color:${EMAIL.fg3};">juneaudigitaldesigns.com</span>
              </td></tr></table>
            </td>
          </tr>

        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}
