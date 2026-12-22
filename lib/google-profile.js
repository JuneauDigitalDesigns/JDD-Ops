/**
 * The Google Business Profile link the client gave at onboarding, or null.
 *
 * The portal's review requests send a customer to `PortalSite.googleReviewUrl`, and nothing filled
 * it: the client gave their profile on the form, the website linked to it, and the portal's own
 * review button still had nowhere to go until someone typed the same link again.
 *
 * Only a Google address with something after the host counts, and never a Google search page, the
 * same rule the site's review link follows (console/src/lib/reviewLinks.ts).
 */
export function googleProfileUrl(extensions) {
  const profiles = Array.isArray(extensions?.profiles) ? extensions.profiles : [];
  for (const p of profiles) {
    if (p?.kind !== 'google' || typeof p.url !== 'string') continue;
    let u;
    try { u = new URL(p.url.trim()); } catch { continue; }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    const host = u.hostname.toLowerCase();
    const google = host === 'google.com' || host.endsWith('.google.com') || ['maps.app.goo.gl', 'goo.gl', 'g.page', 'g.co'].includes(host);
    if (!google || u.pathname === '/' || u.pathname === '') continue;
    if (host.endsWith('google.com') && u.pathname.startsWith('/search')) continue;
    return p.url.trim();
  }
  return null;
}
