export type AttentionSeverity = 'red' | 'amber' | 'unknown';

export type AttentionGroup =
  | { kind: 'client'; slug: string; brandName: string }
  | { kind: 'tickets' }
  | { kind: 'agency' };

export interface AttentionRow {
  id: string;
  group: AttentionGroup;
  severity: AttentionSeverity;
  area: string;
  title: string;
  detail: string;
  href?: string;
}

export interface AttentionSource {
  name: string;
  read: () => Promise<AttentionRow[]>;
}
