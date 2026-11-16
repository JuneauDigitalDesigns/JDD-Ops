// The home page's Leads badge (Xander, 2026-11-15): it counts leads still in New that arrived since
// Live Leads was last opened. Never one already moved on (Contacted, Scheduled, a client, Lost), and
// never a stored "won", which reads as Scheduled or New client.
//
// Shipped counting every arrival since the stamp, whatever its stage: one ZCOUNT on the index.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countsAsNewArrival } from '../src/lib/leadStages.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');
const lead = (over = {}) => ({ id: 'l', receivedAt: 200, source: 'form', stage: 'new', name: '', businessName: 'Acme', phone: '', planInterest: null, activity: [], ...over });

test('the Leads badge counts New leads that arrived since the board was last opened', () => {
  assert.equal(countsAsNewArrival(lead(), 100), true);
  assert.equal(countsAsNewArrival(lead({ receivedAt: 100 }), 100), false, 'arrived at the stamp: seen');
  assert.equal(countsAsNewArrival(lead({ receivedAt: 50 }), 100), false, 'arrived before the visit');
});

test('it never counts a lead past New, or a stored won', () => {
  for (const stage of ['contacted', 'scheduled', 'lost', 'qualified', 'quoted', 'won']) {
    assert.equal(countsAsNewArrival(lead({ stage }), 100), false, stage);
  }
  // A New client always has its client behind it: the conversion writes the slug with the stage.
  assert.equal(countsAsNewArrival(lead({ stage: 'client', convertedSlug: 'acme', becameClientAt: 250 }), 100), false);
  assert.equal(countsAsNewArrival(lead({ stage: 'won', convertedSlug: 'acme' }), 100), false);
  assert.equal(countsAsNewArrival(lead({ stage: 'new', convertedSlug: 'acme' }), 100), false, 'a lead with a client is a client');
  assert.equal(countsAsNewArrival(lead({ clientCardsAt: 300 }), 100), false);
});

test('the home counts route counts through that rule', () => {
  const queue = read('lib/leadQueue.ts');
  assert.match(queue, /export async function countNewLeadsSince\(/);
  assert.match(queue, /countsAsNewArrival\(/);
  assert.ok(!/export async function countLeadsSince\(/.test(queue), 'the stage-blind count is gone');
  assert.match(read('app/api/home/counts/route.ts'), /countNewLeadsSince\(await sinceOpened\('leads'\)\)/);
});
