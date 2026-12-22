/**
 * Reading and rewriting a client's site.ts as data (moved out of lib/intake.ts so it carries no
 * `server-only` marker: the mockup code, the export and the tests share one parser and one
 * splice). No file access here: callers read and write the file.
 */
import type { ReceptionistMode, WebAddressManager } from '@jdd/schema';
import type { Plan } from './types';

// Mirrors onboard.js loadIntake: strip TS-only syntax and import the schema as a
// data: URL so we can read the same INTAKE/CONTENT the orchestrator reads. Pure
// read — no provisioning side effects.

/** Remove `interface … { … }` blocks honoring nested braces (copied from onboard.js). */
function stripInterfaceBlocks(src: string): string {
  const headerRe = /(?:export\s+)?interface\s+\w+[^{]*\{/g;
  let result = '';
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = headerRe.exec(src)) !== null) {
    const start = m.index;
    let depth = 0;
    let i = start + m[0].length - 1;
    for (; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}') {
        depth--;
        if (depth === 0) {
          i++;
          break;
        }
      }
    }
    result += src.slice(lastIndex, start);
    lastIndex = i;
    headerRe.lastIndex = i;
  }
  result += src.slice(lastIndex);
  return result;
}

export interface RawSite {
  brand?: {
    name?: string;
    short?: string;
    /**
     * The number the SITE advertises. Read so the roster can compare it against
     * `env.TWILIO_NUMBER` and tell "number bought" from "number published" — see
     * `SiteInfo.brandPhone`.
     */
    phone?: string;
    palette?: Record<string, string>;
  };
  seo?: { canonical?: string };
  _meta?: { missing_fields?: string[]; missingFields?: string[]; selectedPlan?: Plan; copyBrief?: unknown; externalManaged?: boolean };
  [k: string]: unknown;
}

export interface RawIntake {
  plan: Plan;
  /**
   * The client's receptionist activation choice. Present on INTAKE-format schemas (the wizard
   * writes it); absent on legacy CONTENT files, which predate the field. Undefined is "not yet
   * stated" — never "declined" — so a pre-feature client keeps the full stack they paid for.
   */
  receptionistMode?: ReceptionistMode;
  /** The client's "Which phone should ring first?" (@jdd/schema v1.52.0). The first site's only. */
  ringFirstPhone?: string;
  /** Who looks after the client's web address today, for connecting it at go-live. */
  webAddressManager?: WebAddressManager;
  sites: RawSite[];
}

/**
 * Parse site.ts SOURCE (not a path) into { plan, sites }, or null if it can't be read.
 *
 * Split out from loadIntake because the deploy diff needs to parse the version of site.ts
 * that is COMMITTED — read via `git show origin/<branch>:src/data/site.ts` — which never
 * exists as a file on disk. The on-disk loader below is now just this plus a read.
 */
export async function parseIntakeSource(src: string): Promise<RawIntake | null> {
  try {
    const stripped = stripInterfaceBlocks(src)
      .replace(/:\s*SiteContent/g, '')
      .replace(/:\s*Intake/g, '')
      .replace(/^import .*$/gm, '')
      .replace(/^export type .*?;$/gms, '');
    const dataUrl = 'data:text/javascript;base64,' + Buffer.from(stripped).toString('base64');
    const mod = await import(/* webpackIgnore: true */ dataUrl);
    if (mod.INTAKE) return mod.INTAKE as RawIntake;
    if (mod.CONTENT) {
      const plan: Plan = mod.CONTENT?._meta?.selectedPlan ?? 'growth';
      return { plan, sites: [mod.CONTENT as RawSite] };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Replace the data object in site.ts SOURCE, keeping everything before the export statement
 * (lib/export.ts rewriteClientSchema's splice, which now calls this). Null when the source has no
 * recognized `export const INTAKE` / `export const CONTENT` declaration.
 */
export function spliceSchemaSource(src: string, data: unknown): string | null {
  const m = /^export\s+const\s+(INTAKE|CONTENT)\s*(:\s*[A-Za-z_$][\w$]*)?\s*=\s*/m.exec(src);
  if (!m) return null;
  const head = src.slice(0, m.index);
  const decl = `export const ${m[1]}${m[2] ?? ''} = `;
  return `${head}${decl}${JSON.stringify(data, null, 2)};\n`;
}

/** True when the source declares the INTAKE envelope (else the CONTENT shape). */
export function isIntakeSource(src: string): boolean {
  return /^export\s+const\s+INTAKE\b/m.test(src);
}
