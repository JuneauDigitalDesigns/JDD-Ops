/**
 * JDD-branded welcome email for a client who has been converted from a lead but hasn't signed up
 * on the agency site yet. Its one job is to get them to the sign-up link, which is the gate in
 * front of onboarding.
 *
 * No em-dashes anywhere in the copy.
 */
import { PLAN_LABELS } from '@jdd/schema';
import { welcomeSignupUrl } from '../welcomeLink';
import { brandedEmailHtml, button, escapeHtml, paragraph, small } from './letterhead';

export interface WelcomeEmailParams {
  /** Business name, for the greeting. */
  clientName: string;
  plan: 'website' | 'starter' | 'growth' | 'enterprise';
}

export function buildWelcomeEmail(p: WelcomeEmailParams): {
  subject: string;
  html: string;
  text: string;
} {
  const ctaUrl = welcomeSignupUrl(p.plan);
  // From the schema's one map: the id `starter` is Pro now, never "Starter".
  const planLabel = PLAN_LABELS[p.plan].name;
  const name = p.clientName.trim();

  const subject = `Welcome to Juneau Digital Designs${name ? `, ${name}` : ''}`;

  const html = brandedEmailHtml({
    title: escapeHtml(subject),
    body:
      paragraph(`Hi${name ? ` ${escapeHtml(name)}` : ''},`) +
      paragraph(
        'Welcome to Juneau Digital Designs. We are glad to be working with you, and we are ready to start on your website.',
      ) +
      paragraph(
        `The next step is to create your account and finish a short onboarding form for the <strong>${escapeHtml(planLabel)}</strong> plan. It takes about 10 minutes and gives us everything we need to build your site.`,
      ) +
      button(ctaUrl, 'Get started') +
      small('Once you finish, we take it from there. If you have any questions along the way, just reply to this email.'),
  });

  const text = `Hi${name ? ` ${name}` : ''},

Welcome to Juneau Digital Designs. We are glad to be working with you, and we are ready to start on your website.

The next step is to create your account and finish a short onboarding form for the ${planLabel} plan. It takes about 10 minutes and gives us everything we need to build your site.

Get started: ${ctaUrl}

Once you finish, we take it from there. If you have any questions along the way, just reply to this email.

Juneau Digital Designs`;

  return { subject, html, text };
}
