// The brand box left of the business name in every nav and footer, and the footer's copyright line
// (Xander 2026-11-11, from his Tracewell front-to-back test; mockup "The logo goes in the brand box").
// Mockup approved by Xander 2026-11-11: the light tile, and word for word the copyright line
// (W1), the footer columns (W2, W3) and the Studio label "Logo" (W4). The credit (W5) is his own pick.
//
// Two logos (Xander, 2026-11-19): "the one in the nav bar would be a monogram, and then the one in
// the footer would be a word mark". Each caller says which place it is:
//
//   mark="monogram"  every nav: the MONOGRAM (images.nav.logoImage) beside the name, at the nav's own
//                    box height. A square mark sits in a square; a wider one (Autobridge's real
//                    monogram is 2.4 to 1) keeps its height and widens to at most 3 to 1. It never
//                    shrinks to make room, so it is never squeezed. A nav with a booking button on a
//                    phone passes phone={false}: there the name alone fits and the mark would push
//                    a long first word under the call button (measured at 375px). With no monogram
//                    nothing is drawn and the nav shows the name alone ("Name only"), never the
//                    wordmark and no longer the template's own box.
//   mark="wordmark"  every footer: the WORDMARK (images.footer.logoImage), about 40px tall and up to
//                    about 200px wide, in place of the text name, so it carries the business name as
//                    its alt text and the footer drops its text name (`logoUrl`). With no wordmark,
//                    the monogram square beside the name ("Monogram + name"); with neither, nothing.
//
// The tile is white on purpose, not a palette token: most logos are drawn for a white ground, and
// straight on a dark footer (or a dark nav a client picks) they disappear. The monogram is alt=""
// because the business name sits right beside it as text.
//
// Both go through imageAt: the export rewrites each to a localized base (/img/<hash>) and the
// pipeline writes <hash>-<width>.webp beside it, or ships a plain SVG as itself (image-pipeline.ts,
// `isLogo`: no crop, no grade).
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/brand-chrome.test.mjs).
import { E } from '@/lib/editable';
import { imageAt } from '@/lib/localImage';
import { businessName, legalName, logoUrl, monogramUrl } from '@/lib/brandChrome';

/** The monogram's tile: the nav's box height, at least square, the mark at most 3 to 1 inside it. */
const SIZE = {
  // 36px (h-9), as most navs and every footer draw it.
  md: { tile: 'h-9 min-w-[36px]', img: 'h-[30px] max-w-[90px]' },
  // 32px on a phone, 36px from md: Plumbing's and Roofing's navs.
  sm: { tile: 'h-8 min-w-[32px] md:h-9 md:min-w-[36px]', img: 'h-[26px] max-w-[78px] md:h-[30px] md:max-w-[90px]' },
} as const;

export function BrandBox({
  content,
  mark,
  radius,
  size = 'md',
  ring = false,
  phone = true,
}: {
  content: unknown;
  /** Which place this is: a nav's monogram, or a footer's wordmark (the monogram when it has none). */
  mark: 'monogram' | 'wordmark';
  /** The tile's corner class, e.g. `rounded-[10px]`, so each vertical keeps its own shape. */
  radius: string;
  size?: keyof typeof SIZE;
  /** A hairline around the tile, for a light nav where white meets white. */
  ring?: boolean;
  /** false: the monogram shows from sm up only, the name alone on a phone. */
  phone?: boolean;
}) {
  const edge = ring ? 'ring-1 ring-inset ring-rule' : '';
  const wordmark = mark === 'wordmark' ? logoUrl(content) : '';
  if (wordmark) {
    // A pill's round ends would clip the ends of a wordmark, so a round tile gets more room inside.
    const inset = radius === 'rounded-full' ? 'px-4' : 'px-2';
    return (
      <span className={`flex h-12 shrink-0 items-center overflow-hidden bg-white ${inset} ${radius} ${edge}`}>
        <img src={imageAt(wordmark, 640)} alt={businessName(content)} className="block h-10 w-auto max-w-[192px] object-contain" />
      </span>
    );
  }
  const monogram = monogramUrl(content);
  if (!monogram) return null;
  return (
    <span className={`${phone ? 'flex' : 'hidden sm:flex'} shrink-0 items-center justify-center overflow-hidden bg-white p-[3px] ${SIZE[size].tile} ${radius} ${edge}`}>
      <img src={imageAt(monogram, 640)} alt="" className={`block w-auto object-contain ${SIZE[size].img}`} />
    </span>
  );
}

/** The agency's site, the credit's only link. */
export const AGENCY_URL = 'https://www.juneaudigitaldesigns.com';

/**
 * "Created by Juneau Digital Designs" in every footer's bottom bar, the name the link (Xander
 * 2026-11-11, words picked by him). rel="nofollow": the same link in the footer of every client site
 * is what Google calls a link scheme unless it passes no ranking (his call, 2026-11-11). Not
 * editable: it is the agency's, not the client's.
 */
export function AgencyCredit({ className = '' }: { className?: string }) {
  return (
    <span className={className}>
      Created by{' '}
      <a href={AGENCY_URL} rel="nofollow noopener" target="_blank" className="underline-offset-2 hover:underline">
        Juneau Digital Designs
      </a>
    </span>
  );
}

/** "© 2026 <legal name>. All rights reserved." The name stays editable where it lives. */
export function Copyright({ content, year = new Date().getFullYear() }: { content: unknown; year?: number }) {
  const n = legalName(content);
  return (
    <>
      © {year} <E p={n.path}>{n.text}</E>. All rights reserved.
    </>
  );
}
