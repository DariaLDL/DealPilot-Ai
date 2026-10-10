import type { ImportedProcurement } from '@workspace/api-client-react';
import type { Opportunity } from '../data/opportunities';

/** Use the existing algorithm without guessing a category, price or keywords. */
export function toImportedOpportunity(item: ImportedProcurement): Opportunity {
  return {
    id: `csv-${item.id}`, title: item.title, buyer: item.buyer,
    region: item.region, industry: item.industry, description: item.description,
    keywords: [], budgetPrice: item.price, deadline: item.deadline,
  };
}
