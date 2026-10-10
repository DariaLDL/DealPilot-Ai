import type { CompanyProfileInput } from '@workspace/api-client-react';
import type { Opportunity } from '../data/opportunities.ts';

export type CompanyProfile = CompanyProfileInput;

export type ScoreBreakdown = {
  total: number;
  industry: number;
  region: number;
  keywords: number;
  budget: number;
  exclusionPenalty: number;
  matchedKeywords: string[];
  profileKeywords: string[];
  matchedProducts: string[];
  profileProducts: string[];
  matchedExclusions: string[];
  exclusionTerms: string[];
};

export const defaultProfile: CompanyProfile = {
  companyName: 'ООО «Северная инженерная группа»',
  industry: 'Строительство',
  homeRegion: 'Санкт-Петербург',
  productsServices: 'монтаж, проектирование, инженерное оборудование, обслуживание объектов',
  targetRegions: ['Санкт-Петербург', 'Ленинградская область', 'Москва'],
  minBudgetRub: 700000,
  maxBudgetRub: 6000000,
  keywords: 'монтаж, проектирование, оборудование, обслуживание, поставка',
  exclusionKeywords: '',
};

export function normalize(value: string): string {
  return value.toLocaleLowerCase('ru').replace(/\s+/g, ' ').trim();
}

function terms(value: string): string[] {
  return [...new Set(value.split(/[,\n;]/).map(normalize).filter(Boolean))];
}

function matchingTerms(sourceTerms: string[], searchable: string): string[] {
  return sourceTerms.filter((term) => searchable.includes(term));
}

export function scoreOpportunity(opportunity: Opportunity, profile: CompanyProfile): ScoreBreakdown {
  const profileKeywords = terms(profile.keywords);
  const profileProducts = terms(profile.productsServices);
  const exclusionTerms = terms(profile.exclusionKeywords);
  const searchable = normalize([
    opportunity.title,
    opportunity.buyer,
    opportunity.description,
    opportunity.industry,
    opportunity.region,
    ...opportunity.keywords,
  ].join(' '));
  const matchedKeywords = matchingTerms(profileKeywords, searchable);
  const matchedProducts = matchingTerms(profileProducts, searchable);
  const matchedExclusions = matchingTerms(exclusionTerms, searchable);
  const positiveTerms = [...new Set([...profileKeywords, ...profileProducts])];
  const positiveMatches = matchingTerms(positiveTerms, searchable);
  const industry = opportunity.industry === profile.industry ? 30 : 0;
  const region = opportunity.region === profile.homeRegion || profile.targetRegions.includes(opportunity.region) ? 25 : 0;
  const keywords = positiveTerms.length ? (25 * positiveMatches.length) / positiveTerms.length : 0;
  const budget = opportunity.budgetMin >= profile.minBudgetRub && opportunity.budgetMax <= profile.maxBudgetRub ? 20 : 0;
  const exclusionPenalty = Math.min(35, matchedExclusions.length * 15);
  const rawTotal = industry + region + keywords + budget - exclusionPenalty;
  const total = Math.round(Math.max(0, Math.min(100, rawTotal)) * 10) / 10;
  return {
    total,
    industry,
    region,
    keywords,
    budget,
    exclusionPenalty,
    matchedKeywords,
    profileKeywords,
    matchedProducts,
    profileProducts,
    matchedExclusions,
    exclusionTerms,
  };
}
