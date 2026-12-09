const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateFee, validateAmount } = require('../src/fee');

// The five cases from the brief of tha task 2
const cases = [
  [10.0, 2.0],
  [50.0, 2.0],
  [66.67, 2.0],
  [100.0, 3.0],
  [1000.0, 30.0],
];
for (const [amount, expected] of cases) {
  test(`fee for ${amount} is ${expected}`, () => {
    assert.equal(calculateFee(amount), expected);
  });
}

test('3% is rounded to the nearest cent, not the nearest dollar', () => {
  assert.equal(calculateFee(250), 7.5); // old code returned whole dollars
  assert.equal(calculateFee(333.33), 10); // 9.9999 -> 10.00
});

test('minimum fee applies until 3% of the amount passes USD 2.00', () => {
  assert.equal(calculateFee(66.66), 2.0);
  assert.equal(calculateFee(70), 2.1);
});

test('calculateFee rejects bad input', () => {
  assert.throws(() => calculateFee('100'));
  assert.throws(() => calculateFee(NaN));
  assert.throws(() => calculateFee(-5));
});

test('validateAmount accepts 10 and 1000, rejects outside or odd values', () => {
  assert.equal(validateAmount(10), null);
  assert.equal(validateAmount(1000), null);
  assert.match(validateAmount(9.99), /between 10 and 1000/);
  assert.match(validateAmount(1000.01), /between 10 and 1000/);
  assert.match(validateAmount('50'), /must be a number/);
  assert.match(validateAmount(10.123), /2 decimal places/);
});
