'use client';
// ─────────────────────────────────────────────────────────────────────────────
// ReviewFunnel — the customer review funnel every client site publishes at /review
// (the client shares the link + a QR code with their customers). Deliberately PLAIN
// and UNBRANDED: one neutral card on a neutral ground, in a system font, so it does
// not look like the client's own marketing site. The only client marks are the small
// logo/name top-left (a link home) and the "Powered by Juneau Digital Designs" credit.
//
// The funnel (mockup approved by Xander 2026-11-30):
//   - 4–5★  → the client's Google review page (redirect, with a button as a fallback).
//             No Google URL → a plain thank-you, never a broken redirect.
//   - 1–3★  → the same Google button, at once, above a private feedback form that POSTs to
//             /api/review-feedback (which forwards it to the agency, where it lands in the
//             client's portal Reviews tab). Until 2026-12-22 the link came only after the form,
//             and quietly; Xander: everyone is shown it right away.
//
// Copied verbatim into every client repo by jdd-ops/lib/site-review.js, so it imports
// nothing but React and carries its own scoped styles (every selector under .jdd-rev,
// so nothing leaks into the site's layout, call bar or fonts).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';

type Stage = 'rate' | 'google' | 'feedback' | 'done';

const RATINGS: { n: number; label: string; note: string }[] = [
  { n: 5, label: 'Excellent', note: 'Loved it' },
  { n: 4, label: 'Good', note: 'Happy with it' },
  { n: 3, label: 'Okay', note: 'Could be better' },
  { n: 2, label: 'Poor', note: 'Not happy' },
  { n: 1, label: 'Bad', note: 'Something went wrong' },
];

function Glyphs({ n }: { n: number }) {
  return (
    <span className="glyphs" aria-hidden>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < n ? '' : 'off'}>
          ★
        </span>
      ))}
    </span>
  );
}

export default function ReviewFunnel({
  businessName,
  logoSrc = '',
  googleReviewUrl = '',
}: {
  businessName: string;
  logoSrc?: string;
  googleReviewUrl?: string;
}) {
  const name = businessName || 'this business';
  const monogram = (businessName || 'JD').replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'JD';

  const [stage, setStage] = useState<Stage>('rate');
  const [stars, setStars] = useState(5);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  // 4–5★ with a Google link: hand the happy customer straight to Google. The button below is a
  // fallback if the browser blocks the navigation.
  useEffect(() => {
    if (stage === 'google' && googleReviewUrl) {
      window.location.href = googleReviewUrl;
    }
  }, [stage, googleReviewUrl]);

  function pick(n: number) {
    setStars(n);
    setStage(n >= 4 ? 'google' : 'feedback');
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    // The honeypot: a field no person can see or reach. Filled → answer like a success so a bot
    // learns nothing, and send nothing onward.
    if (String(data.get('jdd_hp') || '').trim()) {
      setStage('done');
      return;
    }
    const body = {
      stars,
      message: String(data.get('message') || '').trim(),
      name: String(data.get('name') || '').trim(),
      contact: String(data.get('contact') || '').trim(),
      jdd_hp: '',
    };
    if (!body.message) {
      setError('Please tell us what happened.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/review-feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (res.ok && json?.ok) {
        setStage('done');
        return;
      }
      setError(
        res.status === 429
          ? 'You have sent a few of these already — please try again a little later.'
          : "We couldn't send that just now. Please try again in a moment.",
      );
    } catch {
      setError("We couldn't send that just now. Please try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="jdd-rev">
      <style>{CSS}</style>
      <div className="wrap">
        <div className="topbar">
          <a className="logo" href="/" aria-label={`${name} home`}>
            {logoSrc ? (
              <img className="logo-img" src={logoSrc} alt="" />
            ) : (
              <span className="mark">{monogram}</span>
            )}
            <span className="logo-name">{name}</span>
          </a>
        </div>

        {stage === 'rate' && (
          <section className="card">
            <h1>How was your experience?</h1>
            <p className="sub">Tap a rating to let {name} know how they did.</p>
            <div className="stars">
              {RATINGS.map((r) => (
                <button key={r.n} className="star-btn" onClick={() => pick(r.n)} type="button">
                  <Glyphs n={r.n} />
                  <span className="lab">
                    {r.label}
                    <span>{r.note}</span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {stage === 'google' && (
          <section className="card center">
            <div className="big-stars" aria-hidden>
              {'★'.repeat(stars)}
            </div>
            <h1>Thanks so much!</h1>
            {googleReviewUrl ? (
              <>
                <p className="sub">We&rsquo;d love it if you shared that on Google — it only takes a moment.</p>
                <a className="gbtn" href={googleReviewUrl}>
                  <span className="gmark">G</span> Leave a Google review
                </a>
              </>
            ) : (
              <p className="sub">We really appreciate you taking a moment to let {name} know.</p>
            )}
          </section>
        )}

        {stage === 'feedback' && (
          <section className="card">
            <h1>Sorry to hear that.</h1>
            <p className="sub">Tell us what went wrong and we&rsquo;ll make it right. This goes straight to the owner.</p>
            {googleReviewUrl && (
              <p className="gline">
                <a className="gbtn" href={googleReviewUrl}>
                  <span className="gmark">G</span> Leave a Google review
                </a>
              </p>
            )}
            <form className="row" onSubmit={submit} noValidate>
              <div>
                <label htmlFor="jdd-rev-fb">What happened?</label>
                <textarea
                  id="jdd-rev-fb"
                  name="message"
                  placeholder="The more detail, the better we can fix it…"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>
              <div className="grid2">
                <div>
                  <label htmlFor="jdd-rev-nm">
                    Your name <span className="opt">(optional)</span>
                  </label>
                  <input id="jdd-rev-nm" name="name" type="text" placeholder="Jordan Reese" autoComplete="name" />
                </div>
                <div>
                  <label htmlFor="jdd-rev-ct">
                    Phone or email <span className="opt">(optional)</span>
                  </label>
                  <input id="jdd-rev-ct" name="contact" type="text" placeholder="So we can follow up" />
                </div>
              </div>
              {/* honeypot: hidden from people, tempting to bots */}
              <input
                className="jdd-hp"
                name="jdd_hp"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden
              />
              {error && <p className="err">{error}</p>}
              <button className="submit" type="submit" disabled={sending}>
                {sending ? 'Sending…' : 'Send feedback'}
              </button>
            </form>
            <button className="back" onClick={() => setStage('rate')} type="button">
              ← back to ratings
            </button>
          </section>
        )}

        {stage === 'done' && (
          <section className="card center">
            <div className="ok" aria-hidden>
              ✓
            </div>
            <h1>Thank you.</h1>
            <p className="sub">The owner has your note and will be in touch if you left a way to reach you.</p>
            {googleReviewUrl && (
              <p className="golink">
                <a href={googleReviewUrl}>Leave a Google review</a>
              </p>
            )}
          </section>
        )}

        <p className="foot">
          Powered by{' '}
          <a href="https://www.juneaudigitaldesigns.com" target="_blank" rel="noopener">
            Juneau Digital Designs
          </a>{' '}
          · <a href="/">{name}</a>
        </p>
      </div>
    </div>
  );
}

// Scoped styles: every rule under .jdd-rev, so nothing touches the surrounding layout. CSS variables
// live on .jdd-rev (not :root) so the dark-mode query toggles only this page's palette. Neutral and
// unbranded on purpose — the one green accent is the page's own, not the client's palette token.
const CSS = `
.jdd-rev{
  --bg:#f3f2ef; --card:#ffffff; --fg:#1b1a17; --muted:#6b6a63; --line:#e4e2dc;
  --accent:#2f6b4f; --accent-fg:#ffffff; --star:#e8a73a; --star-off:#d7d4cc;
  --field:#faf9f7; --radius:14px;
  --sans:system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
  color:var(--fg); background:var(--bg); font-family:var(--sans); line-height:1.55;
  -webkit-font-smoothing:antialiased; min-height:100vh; min-height:100dvh;
}
@media (prefers-color-scheme:dark){.jdd-rev{
  --bg:#171614; --card:#201e1b; --fg:#f2f0ea; --muted:#a09d94; --line:#34312c;
  --accent:#4f9c76; --accent-fg:#0d0d0b; --star:#f0b44c; --star-off:#403d37; --field:#1a1916; color-scheme:dark;
}}
.jdd-rev *{box-sizing:border-box}
.jdd-rev a{color:inherit}
.jdd-rev .wrap{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;align-items:center;
  padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));
  padding-top:clamp(20px,5vw,56px);padding-bottom:clamp(20px,5vw,56px);gap:20px}
.jdd-rev .topbar{width:100%;max-width:560px;display:flex;align-items:center;gap:10px}
.jdd-rev .logo{display:inline-flex;align-items:center;gap:10px;text-decoration:none;font-weight:800;letter-spacing:-.02em;font-size:18px}
.jdd-rev .logo-img{height:34px;width:auto;max-width:150px;object-fit:contain;display:block}
.jdd-rev .logo .mark{width:34px;height:34px;border-radius:9px;background:var(--accent);color:var(--accent-fg);
  display:grid;place-items:center;font-size:15px;font-weight:800}
.jdd-rev .card{width:100%;max-width:560px;background:var(--card);border:1px solid var(--line);border-radius:var(--radius);
  padding:clamp(24px,5vw,40px);box-shadow:0 1px 2px rgba(0,0,0,.04)}
.jdd-rev h1{margin:0 0 6px;font-size:clamp(22px,4.4vw,27px);letter-spacing:-.02em;text-wrap:balance}
.jdd-rev .sub{margin:0 0 22px;color:var(--muted);font-size:15px}
.jdd-rev .stars{display:flex;flex-direction:column;gap:9px}
.jdd-rev .star-btn{display:flex;align-items:center;gap:14px;width:100%;cursor:pointer;background:var(--field);
  border:1px solid var(--line);border-radius:11px;padding:13px 15px;font:inherit;color:inherit;text-align:left;
  transition:border-color .12s, background .12s, transform .06s}
.jdd-rev .star-btn:hover{border-color:var(--accent);background:var(--card)}
.jdd-rev .star-btn:active{transform:translateY(1px)}
.jdd-rev .star-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.jdd-rev .glyphs{display:inline-flex;gap:2px;font-size:19px;line-height:1;color:var(--star)}
.jdd-rev .glyphs .off{color:var(--star-off)}
.jdd-rev .star-btn .lab{font-weight:600;font-size:14.5px}
.jdd-rev .star-btn .lab span{display:block;font-weight:500;color:var(--muted);font-size:12.5px}
.jdd-rev .center{text-align:center}
.jdd-rev .big-stars{font-size:30px;color:var(--star);letter-spacing:3px;margin:4px 0 14px}
.jdd-rev .gbtn{display:inline-flex;align-items:center;gap:10px;background:var(--accent);color:var(--accent-fg);
  text-decoration:none;font-weight:700;font-size:15px;border:0;border-radius:11px;padding:13px 20px;cursor:pointer;margin-top:6px}
.jdd-rev .gmark{width:20px;height:20px;background:#fff;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#4285F4;font-size:13px}
.jdd-rev .gline{margin:0 0 22px}
.jdd-rev .golink{margin:14px 0 0;font-size:14px}
.jdd-rev .golink a{color:var(--accent);text-decoration:underline;text-underline-offset:3px}
.jdd-rev label{display:block;font-weight:600;font-size:13.5px;margin:0 0 6px}
.jdd-rev .row{display:flex;flex-direction:column;gap:16px}
.jdd-rev textarea,.jdd-rev input{width:100%;font:inherit;color:inherit;background:var(--field);border:1px solid var(--line);
  border-radius:10px;padding:11px 13px;resize:vertical}
.jdd-rev textarea:focus,.jdd-rev input:focus{outline:2px solid var(--accent);outline-offset:1px;border-color:var(--accent)}
.jdd-rev textarea{min-height:120px}
.jdd-rev .grid2{display:flex;gap:12px;flex-wrap:wrap}
.jdd-rev .grid2>div{flex:1;min-width:180px}
.jdd-rev .opt{font-weight:500;color:var(--muted);font-size:12px}
.jdd-rev .jdd-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none}
.jdd-rev .err{margin:0;color:#b4443a;font-size:13.5px}
.jdd-rev .submit{margin-top:4px;width:100%;background:var(--accent);color:var(--accent-fg);border:0;border-radius:11px;
  padding:14px;font:inherit;font-weight:700;font-size:15px;cursor:pointer}
.jdd-rev .submit:active{transform:translateY(1px)}
.jdd-rev .submit:disabled{opacity:.7;cursor:default}
.jdd-rev .back{background:none;border:0;color:var(--muted);font:inherit;font-size:13px;cursor:pointer;padding:8px 0;margin-top:14px;text-decoration:underline}
.jdd-rev .foot{width:100%;max-width:560px;text-align:center;color:var(--muted);font-size:11.5px;margin-top:auto}
.jdd-rev .foot a{color:var(--muted)}
.jdd-rev .ok{width:46px;height:46px;border-radius:50%;background:var(--accent);color:var(--accent-fg);display:grid;place-items:center;margin:0 auto 14px;font-size:24px}
`;
