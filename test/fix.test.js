import test from 'node:test';
import assert from 'node:assert/strict';
import { encode, validate, checksum, randomOrder } from '../src/fix.js';

test('checksum is a zero-padded byte sum mod 256', () => {
  assert.equal(checksum('A'), '065');
  assert.equal(checksum('\x01'), '001');
});
test('valid market and limit orders pass', () => {
  assert.equal(validate(encode({})).ok, true);
  assert.equal(validate(encode({ price: '101.25', side: '2' })).ok, true);
});
for (const [fault, tag] of [['checksum', '10'], ['length', '9'], ['symbol', '55'], ['quantity', '38'], ['price', '44']]) {
  test(`${fault} fault is caught on tag ${tag}`, () => {
    const v = validate(encode({ fault }));
    assert.equal(v.ok, false);
    assert.equal(v.tag, tag);
  });
}
test('hand edits break the checksum', () => {
  assert.equal(validate(encode({ qty: 100 }).replace('38=100', '38=900')).tag, '10');
});
test('garbage never throws', () => {
  for (const s of ['', '|', '8=', 'hello', '8=FIX.4.4', '8=FIX.4.4|9=0|10=1', '=|=', '8=FIX.4.4|9=5|35=D|10=000|'])
    assert.equal(validate(s).ok, false, s);
});
test('random orders match their intent', () => {
  for (let i = 0; i < 300; i++) {
    assert.equal(randomOrder(false).verdict.ok, true);
    assert.equal(randomOrder(true).verdict.ok, false);
  }
});
