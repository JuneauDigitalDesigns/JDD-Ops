/**
 * Blanks in a template: find them, check them, fill them. Client-safe and pure.
 *
 * A blank is `{{fieldKey}}`, spaces inside the braces allowed. A key that isn't a lead field is an
 * error the editor shows and the save refuses, so a typo can't reach a recipient as "{{bussinessName}}".
 */
import { FIELD_KEYS, fieldByKey } from './fields';

const BLANK = /\{\{\s*([A-Za-z][A-Za-z0-9]*)\s*\}\}/g;

/** The keys a text uses, in order, each once. */
export function blanksIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(BLANK)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** Keys that aren't lead fields, plus any `{{` left that isn't a well-formed blank. */
export function unknownBlanks(text: string): string[] {
  const bad = blanksIn(text).filter((k) => !FIELD_KEYS.has(k));
  const stray = text.replace(BLANK, '').match(/\{\{[^}]*\}?\}?/g) ?? [];
  return [...bad, ...stray];
}

export interface FillResult {
  text: string;
  /** Keys this lead has no value for, in order. Left in the text as `{{key}}`. */
  missing: string[];
}

/** Fill every blank the values hold; leave the rest as written and list them. */
export function fill(text: string, values: Record<string, string | null | undefined>): FillResult {
  const missing: string[] = [];
  const out = text.replace(BLANK, (whole, key: string) => {
    const v = values[key];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (!missing.includes(key)) missing.push(key);
    return whole;
  });
  return { text: out, missing };
}

/** True when a text still has a blank in it, filled or not. The send's last word. */
export const hasBlank = (text: string): boolean => /\{\{/.test(text);

export const blankLabel = (key: string): string => fieldByKey(key)?.label ?? key;
