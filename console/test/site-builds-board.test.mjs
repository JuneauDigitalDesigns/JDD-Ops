// The leads board's Site builds strip (Leads Board v5, approved word for word on 2026-11-27,
// https://claude.ai/artifact/42XZaJCdfDPtFqd1GU85iK). A drop on a tile asks to open that trade's
// mockup and moves nothing: only a paid conversion makes a New client (2026-11-15 one-funnel rule).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { BOARD } from '../src/lib/lead-board-copy.ts';
import { stageMoveError } from '../src/lib/leadStages.ts';
import { tileForLead } from '../src/lib/siteBuildView.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

test('M1 to M17 are the approved words', () => {
  assert.equal(BOARD.siteBuilds, 'Site builds');
  assert.equal(BOARD.siteBuildsHint, 'Drop a lead on a trade to build its site.');
  assert.equal(BOARD.tileReady, 'Ready');
  assert.equal(BOARD.buildOnMockup('Plumbing'), 'Build on the Plumbing mockup');
  assert.equal(BOARD.askBuild('Summit Plumbing', 'Plumbing'), 'Build a site for Summit Plumbing on the Plumbing mockup?');
  assert.equal(BOARD.openMockup, 'Open mockup');
  assert.equal(BOARD.itsTradeIs('Plumbing'), 'Its trade is Plumbing.');
  assert.equal(BOARD.mockupHolds('Roofing', 'Bayside Roofing Co'), 'The Roofing mockup holds Bayside Roofing Co.');
  assert.equal(BOARD.mockupHeldSince('Nov 26'), 'Started Nov 26. Clearing it puts the sample site back on its live link.');
  assert.equal(BOARD.clearAndStart, 'Clear and start');
  assert.equal(BOARD.mockupWaitingOnPayment, 'Waiting on payment. The mockup clears once the order is paid, promoted or cancelled.');
  assert.equal(BOARD.siteBuildChip('Roofing'), 'Site build · Roofing');
  assert.equal(BOARD.readyToPromote, 'Ready to promote');
  assert.equal(BOARD.siteBuildStarted('Roofing'), 'Site build started on Roofing');
  assert.equal(BOARD.promotedAwaitingPayment('gulf-coast-wash'), 'Promoted to gulf-coast-wash, awaiting payment');
});

test('a drop on a tile asks and moves nothing; New client still only opens the close wizard', () => {
  const board = read('components/leads/LeadBoard.tsx');
  const end = board.slice(board.indexOf('const onDragEnd'), board.indexOf('const hintFor'));
  const buildBranch = end.slice(end.indexOf('if (overId.startsWith(BUILD_DROP_PREFIX))'), end.indexOf('const to = stageOf'));
  assert.match(buildBranch, /onAskBuild\?\.\(id, overId\.slice\(BUILD_DROP_PREFIX\.length\)\)/);
  assert.match(buildBranch, /return;/);
  assert.ok(!/onPlace/.test(buildBranch), 'the card keeps its column');
  assert.ok(end.indexOf('BUILD_DROP_PREFIX') < end.indexOf('dropAction('), 'checked before any column move');
  // The board's rule is unchanged: nothing but the conversion makes a New client.
  assert.equal(stageMoveError({ stage: 'contacted' }, 'client'), 'Only the close wizard makes a lead a New client.');
});

test('the ask fills the mockup and opens the build with a full page load', () => {
  const dialog = read('components/leads/SiteBuildDialog.tsx');
  assert.match(dialog, /fetch\(`\/api\/leads\/\$\{encodeURIComponent\(leadId\)\}\/site-build`/);
  assert.match(dialog, /window\.location\.assign\(data\.href\)/, 'not router.push: nothing of an earlier build stays in memory');
  assert.ok(!/router\.push/.test(dialog));
});

test('the card\'s chip follows the tile that holds its lead', () => {
  const tiles = [
    { vertical: 'roofing', label: 'Roofing', slug: '_mockup_roofing', ready: true, liveHost: null, close: 'paid', holder: { leadId: 'a', business: 'A', session: 's', startedAt: '' } },
    { vertical: 'hvac', label: 'HVAC', slug: '_mockup_hvac', ready: true, liveHost: null, close: 'none', holder: null },
  ];
  assert.equal(tileForLead(tiles, 'a')?.vertical, 'roofing');
  assert.equal(tileForLead(tiles, 'b'), null);
});
