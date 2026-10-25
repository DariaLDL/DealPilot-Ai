import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEconomics, validateEconomicsInput, type EconomicsInput } from './economics.ts';

const example: EconomicsInput = {
  initialPrice: 1_000_000,
  plannedDiscountPercent: 10,
  productCost: 500_000,
  logistics: 25_000,
  installation: 15_000,
  bankGuarantee: 10_000,
  otherCosts: 5_000,
};

test('calculates offer price, total costs, profit, sales margin and offer-price break-even', () => {
  assert.deepEqual(calculateEconomics(example), {
    offerPrice: 900_000,
    totalCosts: 555_000,
    profit: 345_000,
    salesMarginPercent: 38.33,
    breakEvenOfferPrice: 555_000,
    unprofitable: false,
  });
});

test('flags an unprofitable purchase and never shows a positive margin', () => {
  const result = calculateEconomics({ ...example, productCost: 950_000 });
  assert.equal(result.offerPrice, 900_000);
  assert.equal(result.totalCosts, 1_005_000);
  assert.equal(result.profit, -105_000);
  assert.equal(result.salesMarginPercent, -11.67);
  assert.equal(result.unprofitable, true);
});

test('keeps profit and costs unknown until their required inputs are entered', () => {
  const result = calculateEconomics({ ...example, productCost: null, logistics: null });
  assert.equal(result.offerPrice, 900_000);
  assert.equal(result.totalCosts, null);
  assert.equal(result.profit, null);
  assert.equal(result.breakEvenOfferPrice, null);
  assert.equal(result.unprofitable, false);
});

test('validates negative, excessive, over-precision and out-of-range discount values', () => {
  assert.match(validateEconomicsInput({ ...example, logistics: -1 }) ?? '', /Логистика/);
  assert.match(validateEconomicsInput({ ...example, initialPrice: 1_000_000.001 }) ?? '', /двух знаков/);
  assert.match(validateEconomicsInput({ ...example, plannedDiscountPercent: 100.01 }) ?? '', /дисконт/);
  assert.equal(validateEconomicsInput(example), null);
});

test('zero offer price has no undefined or infinite margin', () => {
  const result = calculateEconomics({ ...example, initialPrice: 0, productCost: 0, logistics: 0, installation: 0, bankGuarantee: 0, otherCosts: 0 });
  assert.equal(result.profit, 0);
  assert.equal(result.salesMarginPercent, null);
  assert.equal(result.unprofitable, false);
});
