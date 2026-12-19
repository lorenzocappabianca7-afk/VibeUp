import {
  estimateLocationFilteredCostRange,
} from "@/lib/location-preview-price";
import type { PreviewPriceLocation } from "@/lib/location-preview-price";
import {
  budgetDistanceTotal,
  budgetOverageAboveSelectedMax,
  totalMatchesBudgetBands,
  type PartyCriteria,
} from "@/types/party-criteria";

export interface BudgetGroups<T> {
  inBudget: T[];
  overBudget: Array<{ location: T; overageTotal: number }>;
}

/**
 * A venue is in budget when its starting total falls in any selected band.
 * The rest stay visible, nearest miss first.
 * Returns null when the guest has not picked a band.
 */
export function splitLocationsByBudget<T extends PreviewPriceLocation>(
  locations: readonly T[],
  criteria: PartyCriteria,
): BudgetGroups<T> | null {
  const bands = criteria.budgetBands;
  if (!bands || bands.length === 0) return null;

  const inBudget: T[] = [];
  const outside: Array<{ location: T; overageTotal: number; distance: number; index: number }> = [];
  locations.forEach((location, index) => {
    const total = estimateLocationFilteredCostRange(location, criteria).min;
    if (totalMatchesBudgetBands(total, bands)) {
      inBudget.push(location);
      return;
    }
    outside.push({
      location,
      overageTotal: budgetOverageAboveSelectedMax(total, bands),
      distance: budgetDistanceTotal(total, bands),
      index,
    });
  });
  outside.sort((left, right) => left.distance - right.distance || left.index - right.index);
  return {
    inBudget,
    overBudget: outside.map(({ location, overageTotal }) => ({
      location,
      overageTotal,
    })),
  };
}

/** Whole euros, and at least 1 when the venue is actually over the ceiling. */
export function roundedOverageEuros(overageTotal: number) {
  const rounded = Math.round(overageTotal);
  return rounded < 1 ? 1 : rounded;
}
