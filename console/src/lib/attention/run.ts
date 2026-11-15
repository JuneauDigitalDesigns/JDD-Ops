import type { AttentionRow, AttentionSeverity, AttentionSource } from './types';

/**
 * Runs every Needs attention source, each on its own.
 *
 * A source that throws becomes one grey row naming it, rather than silently contributing nothing:
 * an empty result from a source we couldn't read would look exactly like a source with nothing to
 * report, and the home page's "Nothing wrong" line is only honest if every source was actually read.
 * One source failing never hides another's rows.
 *
 * Pure (no I/O of its own), so the suite runs it against real failing and succeeding sources.
 */
export async function runAttentionSources(sources: readonly AttentionSource[]): Promise<AttentionRow[]> {
  const settled = await Promise.allSettled(sources.map((s) => s.read()));
  const rows: AttentionRow[] = [];
  settled.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      rows.push(...result.value);
    } else {
      rows.push(failedSourceRow(sources[i].name, result.reason));
    }
  });
  return rows;
}

/** H10. The source's own `name` is approved wording that belongs to the feature that adds it. */
export function failedSourceRow(name: string, err: unknown): AttentionRow {
  return {
    id: `source-failed:${name}`,
    group: { kind: 'agency' },
    severity: 'unknown',
    area: '',
    title: `Couldn’t check ${name}`,
    detail: err instanceof Error ? err.message : String(err),
  };
}

/** Lower is worse. Mirrors @jdd/schema's severityRank for the three severities a row can carry. */
export function attentionRank(s: AttentionSeverity): number {
  return s === 'red' ? 0 : s === 'amber' ? 1 : 2;
}
