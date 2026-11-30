/**
 * scripts/provision-agency-number.mjs — find (and, only when told to, buy) Juneau Digital Designs'
 * own business Twilio number. The sibling of onboard.js provisionTwilioNumber, but for JDD's line
 * rather than a client's, so it points the number's voiceUrl at the agency site, not a client host.
 *
 *   node scripts/provision-agency-number.mjs               # SEARCH only (read-only): 407 first, then local
 *   node scripts/provision-agency-number.mjs --search      # (same)
 *   node scripts/provision-agency-number.mjs --buy +1407XXXXXXX
 *         [--voice-url https://www.juneaudigitaldesigns.com/api/voice]   # BUY a specific number + set voiceUrl
 *
 * LOCAL numbers only — never toll-free (a toll-free number can't join the A2P Messaging Service).
 * Buying is deliberately a separate, explicit invocation naming the exact number; the default does
 * nothing but list what's available. Uses the root .env Twilio creds, which are never printed.
 */

import dotenv from 'dotenv';
import twilio from 'twilio';

dotenv.config({ override: true });

const DEFAULT_VOICE_URL = 'https://www.juneaudigitaldesigns.com/api/voice';
// Orlando metro first (407), then the rest of Central Florida, matching onboard.js's defaults.
const AREA_CODES = (process.env.TWILIO_DEFAULT_AREA_CODES || '407,321,689').split(',').map((s) => s.trim()).filter(Boolean);
const REGION = process.env.TWILIO_DEFAULT_REGION || 'FL';

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const valueOf = (f) => {
  const i = args.indexOf(f);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : null;
};

function die(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}
function client() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) die('TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN are not set in the root .env.');
  return twilio(sid, token);
}

async function search() {
  const c = client();
  console.log(`\nSearching for a LOCAL number (never toll-free). Area codes in order: ${AREA_CODES.join(', ')}, then region ${REGION}.\n`);
  const seen = new Set();
  let total = 0;
  for (const areaCode of AREA_CODES) {
    let list = [];
    try {
      list = await c.availablePhoneNumbers('US').local.list({ areaCode: Number(areaCode), limit: 5 });
    } catch (e) {
      const code = e && e.code;
      if (code === 20003 || e.status === 401) die('Twilio auth failed (20003/401) — check the account credentials in .env.');
      console.log(`  ${areaCode}: search error (${code || e.message})`);
      continue;
    }
    if (!list.length) {
      console.log(`  ${areaCode}: none available`);
      continue;
    }
    console.log(`  ${areaCode}: ${list.length} available`);
    for (const n of list) {
      if (seen.has(n.phoneNumber)) continue;
      seen.add(n.phoneNumber);
      total += 1;
      const loc = [n.locality, n.region].filter(Boolean).join(', ');
      console.log(`      ${n.phoneNumber}   ${n.friendlyName}${loc ? `   (${loc})` : ''}`);
    }
  }
  if (!total) {
    console.log(`\nNothing in ${AREA_CODES.join('/')}. Widen TWILIO_DEFAULT_AREA_CODES or search region ${REGION} directly.\n`);
  } else {
    console.log(`\nTo buy one:  node scripts/provision-agency-number.mjs --buy <+1 number from above>\n`);
  }
}

async function buy(phoneNumber, voiceUrl) {
  const c = client();
  if (!/^\+1\d{10}$/.test(phoneNumber)) die(`--buy expects a +1 E.164 number, got: ${phoneNumber}`);
  console.log(`\nBuying ${phoneNumber} and setting voiceUrl → ${voiceUrl} …`);
  let rec;
  try {
    rec = await c.incomingPhoneNumbers.create({ phoneNumber, voiceUrl, voiceMethod: 'POST' });
  } catch (e) {
    die(`Twilio purchase failed (${e && e.code ? e.code : e.message}): ${e && e.message ? e.message : e}`);
  }
  console.log(`\n✓ Bought ${rec.phoneNumber}  (SID ${rec.sid})`);
  console.log(`  voiceUrl: ${rec.voiceUrl}`);
  console.log('\n──────────────────────────────────────────────────────────────');
  console.log('Paste into the AGENCY env:');
  console.log(`  TWILIO_NUMBER=${rec.phoneNumber}`);
  console.log('──────────────────────────────────────────────────────────────\n');
}

if (has('--buy')) {
  const num = valueOf('--buy');
  if (!num) die('--buy needs a number, e.g. --buy +14071234567');
  buy(num, valueOf('--voice-url') || DEFAULT_VOICE_URL).catch((e) => die(e.stack || String(e)));
} else {
  search().catch((e) => die(e.stack || String(e)));
}
