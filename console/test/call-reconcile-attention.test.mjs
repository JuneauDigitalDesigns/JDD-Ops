// Needs attention rows for client calls missing from their call log (src/lib/attention/callReconcileRows.ts).
//
// The alert records are the agency's own shape (juneau-digital-designs app/lib/client-call-reconcile.ts,
// `CallReconcileAlert`), not a vendor payload. The wording is Xander's, approved word for word on
// 2026-11-15 (A1 to A6; A1 and A2 lost their "{Client}: " prefix the same day, since the list
// groups rows under the client), so these tests pin it exactly.
import test from 'node:test';
import assert from 'node:assert/strict';

import { callReconcileRows } from '../src/lib/attention/callReconcileRows.ts';

const alert = (over = {}) => ({
  v: 1,
  acctScope: '0123456789abcdef',
  siteSlug: 'acme-plumbing',
  label: 'Acme (from KV)',
  siteColumn: null,
  missing: [{ callId: 'call_a', startMs: 1, replayedAt: 2 }],
  firstSeenAt: 2,
  updatedAt: 3,
  ...over,
});
const single = { slug: 'acme-plumbing', brandName: 'Acme Plumbing', isEnterprise: false, sites: [{ slug: 'acme-plumbing', brandName: 'Acme Plumbing' }] };
const enterprise = {
  slug: 'orl',
  brandName: 'Orlando Group',
  isEnterprise: true,
  sites: [
    { slug: 'orl-1', brandName: 'Orlando North' },
    { slug: 'orl-2', brandName: 'Orlando East' },
  ],
};

test('A1 + A3: one missing call, under the client the console knows', () => {
  const [row] = callReconcileRows([alert()], [single]);
  assert.deepEqual(row, {
    id: 'callrecon:0123456789abcdef:acme-plumbing',
    group: { kind: 'client', slug: 'acme-plumbing', brandName: 'Acme Plumbing' },
    severity: 'red',
    area: 'voice',
    title: '1 call missing from the call log',
    detail: 'Replayed once and still not logged. Their post-call scenario may be off.',
    href: '/c/acme-plumbing/manage/overview',
  });
});

test('A2: the count is the number of missing calls', () => {
  const missing = [1, 2, 3].map((i) => ({ callId: `call_${i}`, startMs: i, replayedAt: i }));
  const [row] = callReconcileRows([alert({ missing })], [single]);
  assert.equal(row.title, '3 calls missing from the call log');
});

test('A5: an enterprise site is named after the heading, grouped under its client, linked to that site', () => {
  const [row] = callReconcileRows([alert({ siteSlug: 'orl-2', siteColumn: 'orl-2' })], [single, enterprise]);
  assert.equal(row.title, '1 call missing from the call log (Orlando East)');
  assert.deepEqual(row.group, { kind: 'client', slug: 'orl', brandName: 'Orlando Group' });
  assert.equal(row.href, '/c/orl/manage/overview?site=orl-2');
});

test("a site whose folder isn't on this machine still shows, under the alert's own label", () => {
  const rows = callReconcileRows([alert({ siteSlug: 'gone-co', label: 'Gone Co' })], [single]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, '1 call missing from the call log');
  assert.deepEqual(rows[0].group, { kind: 'client', slug: 'gone-co', brandName: 'Gone Co' });
});

test('no missing calls, or a vanished record, is no row', () => {
  assert.deepEqual(callReconcileRows([null, alert({ missing: [] })], [single]), []);
});
