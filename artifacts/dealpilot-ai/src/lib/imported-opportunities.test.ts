import test from 'node:test';
import assert from 'node:assert/strict';
import type { ImportedProcurement } from '@workspace/api-client-react';
import { toImportedOpportunity } from './imported-opportunities.ts';
import { scoreOpportunity } from './scoring.ts';
import { industries } from '../data/opportunities.ts';
import { CSV_INDUSTRIES } from '@workspace/api-zod/csv';

const item: ImportedProcurement = {
  id: '00000000-0000-4000-8000-000000000001', title: 'ТЕСТ — поставка офисной мебели',
  buyer: 'ТЕСТ — условный заказчик', region: 'Москва', price: 900000,
  publicationDate: '2026-10-01', deadline: '2026-12-01', procurementNumber: 'TEST-ONLY-001',
  sourceUrl: 'https://example.invalid/test', sourceKey: 'example.invalid',
  description: 'ТЕСТ — офисная мебель и шкафы', industry: 'Мебель и оснащение',
  isTest: true, favorite: false, status: 'Новая', importedAt: '2026-10-11T00:00:00Z',
};
const profile = {
  companyName: 'ТЕСТ — мебель', industry: 'Мебель и оснащение', homeRegion: 'Москва',
  targetRegions: ['Санкт-Петербург'], productsServices: 'офисная мебель', keywords: 'мебель',
  minBudgetRub: 100000, maxBudgetRub: 1000000, exclusionKeywords: '',
};

test('CSV categories match the existing company/profile categories', () => assert.deepEqual(CSV_INDUSTRIES, industries));
test('explicit imported furniture uses unchanged scoring and Russian word forms', () => {
  const scored = scoreOpportunity(toImportedOpportunity(item), profile);
  assert.equal(scored.suitable, true);
  assert.equal(scored.total, 100);
  assert.equal(scored.budget.status, 'fits');
});
test('unknown CSV price stays unknown and requires review, no invented range', () => {
  const opportunity = toImportedOpportunity({ ...item, price: null });
  assert.equal(opportunity.budgetPrice, null);
  assert.equal(opportunity.budgetMin, undefined);
  assert.equal(opportunity.budgetMax, undefined);
  assert.equal(scoreOpportunity(opportunity, profile).budget.status, 'unknown');
});
test('IT CSV entries remain rejected for furniture companies', () => {
  const scored = scoreOpportunity(toImportedOpportunity({ ...item, industry: 'ИТ и телеком', title: 'ТЕСТ — поставка серверов', description: 'ТЕСТ — серверное оборудование' }), profile);
  assert.equal(scored.suitable, false);
  assert.equal(scored.total, null);
});
test('imported exclusions, regions and exact prices retain hard gates', () => {
  assert.equal(scoreOpportunity(toImportedOpportunity({ ...item, price: 1000001 }), profile).budget.status, 'outside');
  assert.equal(scoreOpportunity(toImportedOpportunity({ ...item, region: 'Новосибирская область' }), profile).suitable, false);
  assert.equal(scoreOpportunity(toImportedOpportunity(item), { ...profile, exclusionKeywords: 'шкафы' }).suitable, false);
});
