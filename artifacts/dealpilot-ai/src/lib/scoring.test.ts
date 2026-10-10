import test from 'node:test';
import assert from 'node:assert/strict';
import { opportunities } from '../data/opportunities.ts';
import { defaultProfile, scoreOpportunity, type CompanyProfile } from './scoring.ts';

const baseProfile = (): CompanyProfile => ({
  ...defaultProfile,
  companyName: 'Тестовая компания',
  industry: 'Строительство',
  homeRegion: 'Самарская область',
  targetRegions: [],
  productsServices: 'вентиляции',
  keywords: 'вентиляции',
  exclusionKeywords: '',
  minBudgetRub: 0,
  maxBudgetRub: 20_000_000,
});
const opportunity = opportunities.find((item) => item.id === 'dp-002')!;

test('positive keyword matches add predictable keyword points', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.keywords, 20);
  assert.deepEqual(result.matchedKeywords, ['вентиляции']);
});

test('unmatched positive keyword terms contribute zero and dilute keyword points', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции, космический двигатель';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.keywords, 10);
  assert.deepEqual(result.matchedKeywords, ['вентиляции']);
});

test('product and service terms participate in positive text matches', () => {
  const profile = baseProfile();
  profile.productsServices = 'пусконаладкой';
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.products, 50);
  assert.deepEqual(result.matchedProducts, ['пусконаладкой']);
});

test('repeating terms inside either profile field does not inflate its factor', () => {
  const profile = baseProfile();
  profile.keywords = 'вентиляции, вентиляции, космический двигатель';
  profile.productsServices = 'вентиляции, вентиляции';
  assert.equal(scoreOpportunity(opportunity, profile).keywords, 10);
  assert.equal(scoreOpportunity(opportunity, profile).products, 50);
});

test('exact industry match scores while another category does not', () => {
  const profile = baseProfile();
  assert.equal(scoreOpportunity(opportunity, profile).industry, 30);
  profile.industry = 'ИТ и телеком';
  const mismatch = scoreOpportunity(opportunity, profile);
  assert.equal(mismatch.industry, 0);
  assert.equal(mismatch.total, null);
  assert.equal(mismatch.suitable, false);
});

test('home and target regions match exactly', () => {
  const profile = baseProfile();
  profile.homeRegion = 'Другой регион';
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
  profile.targetRegions = [opportunity.region];
  assert.equal(scoreOpportunity(opportunity, profile).total, 100);
});

test('budget is an inclusive hard constraint, not a source of points', () => {
  const profile = baseProfile();
  profile.minBudgetRub = opportunity.budgetMin;
  profile.maxBudgetRub = opportunity.budgetMax;
  assert.equal(scoreOpportunity(opportunity, profile).total, 100);
  profile.maxBudgetRub = opportunity.budgetMax - 1;
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
  profile.maxBudgetRub = opportunity.budgetMax;
  profile.minBudgetRub = opportunity.budgetMin + 1;
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
});

test('one exclusion term rejects even an otherwise perfect opportunity', () => {
  const profile = baseProfile();
  profile.exclusionKeywords = 'вентиляции';
  const oneMatch = scoreOpportunity(opportunity, profile);
  assert.equal(oneMatch.suitable, false);
  assert.equal(oneMatch.hardConstraintsPassed, false);
  assert.equal(oneMatch.total, null);
  assert.equal(oneMatch.products, 0);
  assert.equal(oneMatch.keywords, 0);
  profile.exclusionKeywords = 'вентиляции, монтаж, проектирование, поставка';
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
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
  assert.equal(scoreOpportunity(opportunity, high).total, null);
});

const procurement = (id: string) => opportunities.find((item) => item.id === id)!;

for (const { id, industry, product, keyword } of [
  { id: 'dp-003', industry: 'Мебель и оснащение', product: 'мебель', keyword: 'офис' },
  { id: 'dp-004', industry: 'Медицина', product: 'медицинское оборудование', keyword: 'диагностика' },
  { id: 'dp-001', industry: 'ИТ и телеком', product: 'серверы', keyword: 'ЦОД' },
]) {
  test(`${industry}: matching business profile qualifies and receives 100`, () => {
    const record = procurement(id);
    const profile = { ...baseProfile(), industry, homeRegion: record.region, productsServices: product, keywords: keyword };
    const result = scoreOpportunity(record, profile);
    assert.equal(result.suitable, true);
    assert.equal(result.total, 100);
    assert.equal(result.blockingReasons.length, 0);
  });

  test(`${industry}: engineering company cannot qualify through budget, region or generic keywords`, () => {
    const record = procurement(id);
    const profile = { ...baseProfile(), homeRegion: record.region, keywords: 'оборудование, монтаж, поставка, обслуживание' };
    const result = scoreOpportunity(record, profile);
    assert.equal(result.hardConstraintsPassed, true);
    assert.equal(result.suitable, false);
    assert.equal(result.total, null);
    assert.equal(result.industry + result.products + result.keywords, 0);
    assert.ok(result.criteria.some((criterion) => criterion.id === 'industry' && !criterion.passed));
    assert.ok(result.criteria.some((criterion) => criterion.id === 'products' && !criterion.passed));
  });
}

test('matching industry alone or industry plus generic product words is insufficient', () => {
  const record = procurement('dp-003');
  for (const productsServices of ['', 'поставка, оборудование, услуги']) {
    const profile = { ...baseProfile(), industry: record.industry, homeRegion: record.region, productsServices, keywords: 'поставка, оборудование' };
    assert.equal(scoreOpportunity(record, profile).total, null);
  }
});

test('keywords cannot override a populated product field with different products', () => {
  const record = procurement('dp-001');
  const profile = { ...baseProfile(), industry: record.industry, homeRegion: record.region, productsServices: 'коммутаторы', keywords: 'ЦОД' };
  const result = scoreOpportunity(record, profile);
  assert.deepEqual(result.matchedKeywords, ['цод']);
  assert.equal(result.total, null);
  assert.equal(result.suitable, false);
});

test('empty product field can use specific keywords, but not general words', () => {
  const record = procurement('dp-003');
  const profile = { ...baseProfile(), industry: record.industry, homeRegion: record.region, productsServices: '', keywords: 'мебель' };
  assert.equal(scoreOpportunity(record, profile).total, 100);
  profile.keywords = 'поставка';
  assert.equal(scoreOpportunity(record, profile).total, null);
});

test('text match is case insensitive, bounded and never based on buyer or region names', () => {
  const record = procurement('dp-003');
  const profile = { ...baseProfile(), industry: record.industry, homeRegion: record.region, productsServices: '  МЕБЕЛЬ  ', keywords: 'МЕБЕЛЬ' };
  assert.equal(scoreOpportunity(record, profile).total, 100);
  for (const term of ['меб', 'Москва', 'Городская среда']) {
    profile.productsServices = term;
    assert.equal(scoreOpportunity(record, profile).total, null);
  }
});

test('criteria explain successful and failed checks, including every blocking reason', () => {
  const profile = { ...baseProfile(), industry: 'ИТ и телеком', homeRegion: 'Москва', maxBudgetRub: 1, exclusionKeywords: 'вентиляции' };
  const result = scoreOpportunity(opportunity, profile);
  assert.equal(result.criteria.length, 6);
  assert.ok(result.criteria.every((criterion) => criterion.explanation.length > 0));
  assert.equal(result.blockingReasons.length, 4);
  assert.equal(result.criteria.find((criterion) => criterion.id === 'products')?.passed, true);
  assert.equal(result.total, null);
});

test('invalid budgets fail closed; a profile with no allowed regions does not qualify', () => {
  const profile = { ...baseProfile(), minBudgetRub: 10, maxBudgetRub: 1 };
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
  profile.minBudgetRub = 0;
  profile.maxBudgetRub = Number.NaN;
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
  profile.maxBudgetRub = 20_000_000;
  profile.homeRegion = '';
  assert.equal(scoreOpportunity(opportunity, profile).total, null);
});

test('all demo results are deterministic: valid bounded score or explicit rejection', () => {
  for (const record of opportunities) {
    const result = scoreOpportunity(record, defaultProfile);
    assert.deepEqual(scoreOpportunity(record, defaultProfile), result);
    assert.equal(result.suitable, result.total !== null);
    if (result.total !== null) assert.ok(result.total >= 0 && result.total <= 100);
    else assert.ok(result.blockingReasons.length > 0);
  }
});
