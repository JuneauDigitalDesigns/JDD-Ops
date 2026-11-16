// The lead card's phone formats as it's typed (Xander, 2026-11-15): "the phone section in the lead
// card should format the phone number like "(407) 555-0399" automatically as its typed."
//
// A complete number is @jdd/schema's formatPhoneDisplay, the formatter the sites and the agency's
// onboarding already use; typePhone only adds the partial steps and keeps the caret in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatPhoneDisplay } from '@jdd/schema';
import { typePhone } from '../src/lib/phoneInput.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

/** Types `chars` one at a time at the end, as a person would. */
function typeAll(chars) {
  let value = '';
  for (const ch of chars) value = typePhone(value, value + ch, value.length + 1).value;
  return value;
}

test('digits format as they are typed', () => {
  assert.equal(typePhone('', '4', 1).value, '(4');
  assert.equal(typeAll('407'), '(407');
  assert.equal(typeAll('4075'), '(407) 5');
  assert.equal(typeAll('4075550'), '(407) 555-0');
  assert.equal(typeAll('4075550399'), '(407) 555-0399');
  assert.equal(typeAll('4075550399'), formatPhoneDisplay('4075550399'), 'the shared formatter at 10 digits');
});

test('a paste in any common form, and a leading 1 or +1, comes out the same', () => {
  for (const pasted of ['+1 407-555-0399', '1.407.555.0399', '407 555 0399', '(407)555-0399', '14075550399', '+14075550399']) {
    assert.equal(typePhone('', pasted, pasted.length).value, '(407) 555-0399', pasted);
  }
  assert.equal(typeAll('14075'), '(407) 5', 'a typed leading 1 is the country code');
});

test('backspace over a dash or a bracket removes the digit before it, and the caret stays put', () => {
  // "(407) 555-|0399", backspace: the dash goes, so the 5 before it goes instead.
  const r = typePhone('(407) 555-0399', '(407) 5550399', 9);
  assert.deepEqual(r, { value: '(407) 550-399', caret: 8 });
  // Backspace over the space after ")".
  assert.deepEqual(typePhone('(407) 5', '(407)5', 5), { value: '(405', caret: 3 });
  // Deleting a digit in the middle keeps the caret where it was.
  assert.deepEqual(typePhone('(407) 555-0399', '(40) 555-0399', 3), { value: '(405) 550-399', caret: 3 });
  // Clearing it.
  assert.deepEqual(typePhone('(4', '(', 1), { value: '', caret: 0 });
});

test('anything that is not a US number is left exactly as typed', () => {
  assert.equal(typePhone('', '+44 20 7946 0958', 16).value, '+44 20 7946 0958');
  assert.equal(typePhone('(407) 555-0399', '(407) 555-03991', 15).value, '(407) 555-03991');
  assert.equal(typePhone('', 'ext 12', 6).value, 'ext 12');
});

test('the lead card uses it, shows any stored number formatted, and still calls and copies', () => {
  const modal = read('components/leads/LeadModal.tsx');
  assert.match(modal, /<EditField label="Phone" value=\{lead\.phone\} type="tel" format=\{typePhone\}/);
  assert.match(modal, /const shownPhone = formatPhoneDisplay\(lead\.phone\);/);
  assert.match(modal, /href=\{`tel:\$\{toE164\(lead\.phone\) \?\? lead\.phone\.replace\(\/\[\^\\d\+\]\/g, ''\)\}`\}/);
  assert.match(modal, /navigator\.clipboard\.writeText\(shownPhone\)/);
});

// Found in the front-to-back test (2026-11-15): Ridgeback's trail shows "(407" saved before the
// full number. The field saved whatever it held on blur, and the API took any non-empty string.
test('only a complete US number is saved, by the card and by the API', async () => {
  const { isCompleteUsPhone } = await import('../src/lib/phoneInput.ts');
  for (const ok of ['(407) 555-0399', '+14075550399', '407.555.0399', '1 407 555 0399']) assert.equal(isCompleteUsPhone(ok), true, ok);
  for (const bad of ['(407', '(407) 555-03', '', '   ', '+44 20 7946 0958', '(407) 555-03991', 'call me']) assert.equal(isCompleteUsPhone(bad), false, bad);
  const modal = read('components/leads/LeadModal.tsx');
  assert.match(modal, /format=\{typePhone\} valid=\{isCompleteUsPhone\}/);
  // An incomplete draft is never handed to onSave: Enter keeps the field open, blur puts the saved number back.
  assert.match(modal, /if \(valid && !valid\(trimmed\)\) \{/);
  const route = read('app/api/leads/route.ts');
  assert.match(route, /if \(body\.phone !== undefined && !isCompleteUsPhone\(body\.phone\)\) \{/);
});
