// Renders the privacy policy (./policy.ts) between the site's own nav and footer. Deliberately
// plain: one readable column in the site's own fonts and colors (the brand tokens the layout sets),
// so it fits whichever template the site was built from without a design of its own.
//
// Copied into every client repo by jdd-ops/lib/site-privacy.js. Self-contained: it imports only
// ./policy, so it builds in any repo and renders in the console's tests.
import { privacyPolicy, type PolicyContent, type Paragraph } from './policy';

/** "Text messages" → "text-messages". */
export function anchorFor(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function Para({ p }: { p: Paragraph }) {
  return (
    <p className="mt-4 text-[16.5px] leading-[1.7] text-ink">
      {p.lead && <em className="font-semibold">{p.lead}</em>}
      {p.lead ? ' ' : ''}
      {p.text}
    </p>
  );
}

export default function PrivacyPolicy({
  content,
  receptionist,
  callback,
}: {
  content: PolicyContent;
  receptionist: boolean;
  callback: boolean;
}) {
  const policy = privacyPolicy(content, { receptionist, callback });
  return (
    <section className="bg-bg">
      <article className="mx-auto max-w-3xl px-5 py-14 sm:px-6 sm:py-20">
        <h1 className="font-heading text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] text-ink sm:text-4xl">{policy.title}</h1>
        <p className="mt-3 text-sm text-inkSoft">Last updated: {policy.updated}</p>
        <p className="mt-8 text-[16.5px] leading-[1.7] text-ink">{policy.intro}</p>

        {policy.sections.map((s) => (
          // A stable anchor per section, from its heading (/privacy#text-messages): quoted in each
          // client's texting campaign registration, so a heading change is an anchor change.
          <section key={s.heading} id={anchorFor(s.heading)} className="mt-10 scroll-mt-24 border-t border-rule pt-8">
            <h2 className="font-heading text-xl font-bold tracking-[-0.01em] text-ink">{s.heading}</h2>
            {s.paragraphs?.map((p, i) => <Para key={i} p={p} />)}
            {s.list && (
              <ul className="mt-4 list-disc space-y-2 pl-5 text-[16.5px] leading-[1.7] text-ink marker:text-accent">
                {s.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {s.after?.map((p, i) => <Para key={i} p={p} />)}
            {s.contact && (
              <address className="mt-4 text-[16.5px] not-italic leading-[1.7] text-ink">
                {s.contact.map((line, i) => (
                  <span key={i}>
                    {i > 0 && <br />}
                    {line.label}
                    {line.href ? (
                      <a href={line.href} className="text-accent underline-offset-2 hover:underline [overflow-wrap:anywhere]">{line.text}</a>
                    ) : (
                      line.text
                    )}
                  </span>
                ))}
              </address>
            )}
          </section>
        ))}
      </article>
    </section>
  );
}
