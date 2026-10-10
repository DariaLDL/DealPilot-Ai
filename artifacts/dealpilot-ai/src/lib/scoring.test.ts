import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunities } from '../data/opportunities.ts';
import { defaultProfile, scoreOpportunity, type CompanyProfile } from './scoring.ts';

const baseProfile = (): CompanyProfile => ({
  ...defaultProfile,
  companyName: 'Тестовая компания',
  industry: 'Строительство',
  homeRegion: 'Санкт-Петербург',
  targetRegions: [],
  productsServices: '',
  keywords: '',
  exclusionKeywords: '',
  minBudgetRub: 0,
  maxBudgetRub: 20_000_000,
});
const opportunity = opportunities.find((item) => item.id === 'dp-002')!;

test('positive keyword matches add predictable keyword points', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.keywords, 25);
  assert.deepEqual(result.matchedKeywords, ['вентиляции']);
});

test('unmatched positive keyword terms contribute zero and dilute keyword points', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции, космический двигатель';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.keywords, 12.5);
  assert.deepEqual(result.matchedKeywords, ['вентиляции']);
});

test('product and service terms participate in positive text matches', () => {
  const profile = baseProfile();
  profile.productsServices = 'пусконаладкой';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.keywords, 25);
  assert.deepEqual(result.matchedProducts, ['пусконаладкой']);
});

test('the same positive term in both profile fields counts only once', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции, космический двигатель';
  profile.productsServices = 'вентиляции';
  assert.equal(scoreOpportunity(opportunity, profile).keywords, 12.5);
});

test('exact industry match scores while another category does not', () => {
  const profile = baseProfile();
  assert.equal(scoreOpportunity(opportunity, profile).industry, 30);
  profile.industry = 'ИТ и телеком';
  assert.equal(scoreOpportunity(opportunity, profile).industry, 0);
});

test('home and target regions match exactly', () => {
  const profile = baseProfile();
  profile.homeRegion = 'Другой регион';
  assert.equal(scoreOpportunity(opportunity, profile).region, 0);
  profile.targetRegions = [opportunity.region];
  assert.equal(scoreOpportunity(opportunity, profile).region, 25);
});

test('budget earns points only when the full opportunity range is in bounds', () => {
  const profile = baseProfile();
  assert.equal(scoreOpportunity(opportunity, profile).budget, 20);
  profile.maxBudgetRub = opportunity.budgetMax - 1;
  assert.equal(scoreOpportunity(opportunity, profile).budget, 0);
});

test('each exclusion term subtracts fifteen points, with the documented cap', () => {
  const profile = baseProfile();
  profile.exclusionKeywords = 'вентиляции';
  const oneMatch = scoreOpportunity(opportunity, profile);
  assert.equal(oneMatch.exclusionPenalty, 15);
  assert.equal(oneMatch.total, 35);
  profile.exclusionKeywords = 'вентиляции, монтаж, проектирование, поставка';
  assert.equal(scoreOpportunity(opportunity, profile).exclusionPenalty, 35);
});

test('final score is clamped to 0–100', () => {
  const high = baseProfile();
  high.industry = opportunity.industry;
  high.homeRegion = opportunity.region;
  high.targetRegions = [opportunity.region];
  high.keywords = 'вентиляции, монтаж, проектирование, поставка';
  high.productsServices = 'пусконаладкой, промышленной вентиляции';
  assert.equal(scoreOpportunity(opportunity, high).total, 100);
  high.exclusionKeywords = 'вентиляции, монтаж, проектирование, поставка, корпус';
  high.industry = 'Несовпадающая категория';
  high.homeRegion = 'Несовпадающий регион';
  high.targetRegions = [];
  high.minBudgetRub = opportunity.budgetMax + 1;
  high.maxBudgetRub = opportunity.budgetMax + 10;
  assert.equal(scoreOpportunity(opportunity, high).total, 0);
});
