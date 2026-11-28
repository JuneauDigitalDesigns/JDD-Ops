/**
 * Turn a filled email into what is sent: an HTML part and a plain-text part with the same words.
 * Client-safe and pure; the send route, the test send and every preview call this one function.
 *
 * The look Xander approved on 2026-11-28 ("Yes, use it"): a personal email, not a newsletter.
 * - 15px Arial/Helvetica, line-height 1.65, at most 600px wide;
 * - `**text**` bold (his closing question), extra space before the P.S.;
 * - the signature beside the monogram, a 2px coral rule between, name bold and title grey;
 * - the footer lines small and grey under a thin rule.
 *
 * Never: images other than the monogram, a tracking pixel, tracked links, colour blocks or buttons.
 */

export interface RenderInput {
  /** The filled body: paragraphs separated by a blank line, `**bold**`. */
  body: string;
  /** Lines as typed in Sender setup. */
  signature: string;
  /** The footer lines, in order: the ad line, the opt-out line, the postal address. Empty ones are left out. */
  footer: string[];
  /** The monogram, embedded as an inline image (cid), shown at this size. */
  logo?: { cid: string; width: number; height: number } | null;
}

export interface Rendered {
  html: string;
  text: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Paragraphs, each a list of trimmed lines. Runs of blank lines collapse to one break. */
export function paragraphs(body: string): string[][] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n+/)
    .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((p) => p.length > 0);
}

const URL_RE = /\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)]/g;

/** One line of body text as HTML: escaped, `**bold**`, bare links made links. */
function inline(line: string): string {
  let out = esc(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(URL_RE, (u) => `<a href="${u}" style="color:#1a56db;">${u}</a>`);
  return out;
}

const plainLine = (line: string) => line.replace(/\*\*(.+?)\*\*/g, '$1');

const FONT = 'font-family:Arial,Helvetica,sans-serif;';

export function renderEmail(input: RenderInput): Rendered {
  const paras = paragraphs(input.body);
  const sig = input.signature.replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const footer = input.footer.map((l) => l.trim()).filter(Boolean);

  const bodyHtml = paras
    .map((lines) => {
      const ps = /^P\.S\./.test(lines[0]);
      return `<p style="margin:${ps ? '18px' : '0'} 0 14px;">${lines.map(inline).join('<br>')}</p>`;
    })
    .join('\n');

  const sigLines = sig
    .map((l, i) =>
      i === 0 ? `<strong style="color:#111111;font-size:15px;">${esc(l)}</strong>`
      : i === 1 ? `<span style="color:#6b6b6b;">${esc(l)}</span>`
      : esc(l),
    )
    .join('<br>');
  const logoCell = input.logo
    ? `<td style="padding:0 14px 0 0;vertical-align:middle;"><img src="cid:${esc(input.logo.cid)}" width="${input.logo.width}" height="${input.logo.height}" alt="JDD" style="display:block;border:0;width:${input.logo.width}px;height:${input.logo.height}px;"></td>`
    : '';
  const sigHtml = sig.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:14px;"><tr>${logoCell}<td style="border-left:2px solid #d2542f;padding:0 0 0 14px;vertical-align:middle;${FONT}font-size:13.5px;line-height:1.45;color:#444444;">${sigLines}</td></tr></table>`
    : '';
  const footHtml = footer.length
    ? `<div style="margin-top:22px;padding-top:10px;border-top:1px solid #e3e3e3;font-size:12px;line-height:1.5;color:#6b6b6b;">${footer.map((l) => `<p style="margin:0 0 4px;">${esc(l).replace(/\n/g, '<br>')}</p>`).join('')}</div>`
    : '';

  const html =
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>` +
    `<body style="margin:0;padding:0;"><div style="${FONT}font-size:15px;line-height:1.65;color:#222222;max-width:600px;">\n${bodyHtml}\n${sigHtml}${footHtml}</div></body></html>`;

  const text = [
    paras.map((lines) => lines.map(plainLine).join('\n')).join('\n\n'),
    sig.join('\n'),
    footer.join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n')
    .concat('\n');

  return { html, text };
}
