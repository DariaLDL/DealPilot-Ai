import type { Opportunity } from '../data/opportunities';

export type CompanyProfile = {
  companyName: string;
  industry: string;
  homeRegion: string;
  targetRegions: string[];
  minBudgetRub: number;
  maxBudgetRub: number;
  keywords: string;
};

export type ScoreBreakdown = {
  total: number;
  industry: number;
  region: number;
  keywords: number;
  budget: number;
  matchedKeywords: string[];
  profileKeywords: string[];
};

export const defaultProfile: CompanyProfile = {
  companyName: 'ООО «Северная инженерная группа»',
  industry: 'Строительство',
  homeRegion: 'Санкт-Петербург',
  targetRegions: ['Санкт-Петербург', 'Ленинградская область', 'Москва'],
  minBudgetRub: 700000,
  maxBudgetRub: 6000000,
  keywords: 'монтаж, проектирование, оборудование, обслуживание, поставка',
};

export function normalize(value: string): string {
  return value.toLocaleLowerCase('ru').replace(/\s+/g, ' ').trim();
}

export function scoreOpportunity(opportunity: Opportunity, profile: CompanyProfile): ScoreBreakdown {
  const profileKeywords = [...new Set(profile.keywords.split(',').map(normalize).filter(Boolean))];
  const searchable = normalize([
    opportunity.title,
    opportunity.buyer,
    opportunity.description,
    ...opportunity.keywords,
  ].join(' '));
  const matchedKeywords = profileKeywords.filter((keyword) => searchable.includes(keyword));
  const industry = opportunity.industry === profile.industry ? 30 : 0;
  const region = opportunity.region === profile.homeRegion || profile.targetRegions.includes(opportunity.region) ? 25 : 0;
  const keywords = profileKeywords.length ? Math.min(25, (25 * matchedKeywords.length) / profileKeywords.length) : 0;
  const budget = opportunity.budgetMin >= profile.minBudgetRub && opportunity.budgetMax <= profile.maxBudgetRub ? 20 : 0;
  return { total: Math.round((industry + region + keywords + budget) * 10) / 10, industry, region, keywords, budget, matchedKeywords, profileKeywords };
}
