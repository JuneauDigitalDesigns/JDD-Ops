import { PLAN_LABELS } from '@jdd/schema';
import { brandedEmailHtml, button, escapeHtml, paragraph, small } from './letterhead';

/** JDD-branded HTML email sent when a client hasn't completed their onboarding wizard. */

export interface OnboardingReminderParams {
  signerName: string;
  signerEmail: string;
  sessionId: string;
  brandName: string;
  plan: string;
  siteUrl?: string;
}

export function buildOnboardingReminderEmail(p: OnboardingReminderParams): {
  subject: string;
  html: string;
  text: string;
} {
  const firstName = p.signerName.split(' ')[0] || p.signerName;
  const portalBase = p.siteUrl || 'https://juneaudigitaldesigns.com';
  const ctaUrl = `${portalBase}/portal/sign-in`;
  // From the schema's one map; a plan this console does not know shows as written, never as another.
  const planLabel = PLAN_LABELS[p.plan as keyof typeof PLAN_LABELS]?.name ?? p.plan;

  const subject = `Don't forget to complete your website setup, ${firstName}`;

  const html = brandedEmailHtml({
    title: escapeHtml(subject),
    body:
      paragraph(`Hi ${escapeHtml(firstName)},`) +
      paragraph(
        `You're almost there! You signed up for the <strong>${escapeHtml(planLabel)}</strong> plan ${p.brandName ? `for <strong>${escapeHtml(p.brandName)}</strong> ` : ''}but haven't finished the onboarding wizard yet. It takes about 10 minutes and gives us everything we need to start building your site.`,
      ) +
      paragraph('Click below to sign in to your portal and pick up where you left off:') +
      button(ctaUrl, 'Complete my onboarding &rarr;') +
      small('If you have any questions before getting started, just reply to this email.'),
  });

  const text = `Hi ${firstName},

You haven't completed your onboarding wizard yet for your ${planLabel} plan${p.brandName ? ` (${p.brandName})` : ''}.

Sign in to your portal to finish up: ${ctaUrl}

It takes about 10 minutes. Reply to this email with any questions.

— Juneau Digital Designs`;

  return { subject, html, text };
}
