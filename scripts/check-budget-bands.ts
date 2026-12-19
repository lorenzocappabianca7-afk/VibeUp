/**
 * Demo budget bands: multi-select, merged chips, and "in any selected range".
 */
import { formatBudgetBandsLabel } from "../src/lib/demo/budget-label.ts";
import {
  budgetOverageAboveSelectedMax,
  budgetOverageTotal,
  mergeBudgetBandSpans,
  normalizePartyCriteria,
  totalMatchesBudgetBands,
} from "../src/types/party-criteria.ts";

const failures: string[] = [];

function check(label: string, actual: unknown, expected: unknown) {
  if (actual !== expected) {
    failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

check(
  "adjacent bands collapse",
  formatBudgetBandsLabel(["1000-2000", "2000-3000"], "it"),
  "1.000–3.000 €",
);
check(
  "a gap stays split",
  formatBudgetBandsLabel(["to-1000", "over-3000"], "it"),
  "fino a 1.000 € · oltre 3.000 €",
);
check(
  "open start merges upward",
  formatBudgetBandsLabel(["to-1000", "1000-2000"], "it"),
  "fino a 2.000 €",
);
check(
  "open end merges downward",
  formatBudgetBandsLabel(["2000-3000", "over-3000"], "it"),
  "oltre 2.000 €",
);
check(
  "english chip",
  formatBudgetBandsLabel(["1000-2000", "2000-3000"], "en"),
  "1,000–3,000 €",
);
check(
  "english split chip",
  formatBudgetBandsLabel(["to-1000", "over-3000"], "en"),
  "up to 1,000 € · over 3,000 €",
);
check(
  "one band",
  formatBudgetBandsLabel(["1000-2000"], "it"),
  "1.000–2.000 €",
);
check(
  "all four bands are the whole range",
  formatBudgetBandsLabel(["to-1000", "1000-2000", "2000-3000", "over-3000"], "it"),
  "tutte le fasce",
);
check(
  "all four bands in english",
  formatBudgetBandsLabel(["over-3000", "to-1000", "2000-3000", "1000-2000"], "en"),
  "every range",
);
check(
  "two non-adjacent middles stay split",
  formatBudgetBandsLabel(["to-1000", "2000-3000"], "it"),
  "fino a 1.000 € · 2.000–3.000 €",
);

check("1500 is in 1000-2000", totalMatchesBudgetBands(1500, ["1000-2000"]), true);
check("500 is outside 1000-2000", totalMatchesBudgetBands(500, ["1000-2000"]), false);
check("500 is in fino a 1000", totalMatchesBudgetBands(500, ["to-1000"]), true);
check("3500 is in oltre 3000", totalMatchesBudgetBands(3500, ["over-3000"]), true);
check(
  "2500 misses the two ends",
  totalMatchesBudgetBands(2500, ["to-1000", "over-3000"]),
  false,
);
check(
  "2500 hits either middle band",
  totalMatchesBudgetBands(2500, ["1000-2000", "2000-3000"]),
  true,
);
check("1000 sits on both low edges", totalMatchesBudgetBands(1000, ["to-1000"]), true);
check("1000 sits on the next band", totalMatchesBudgetBands(1000, ["1000-2000"]), true);
check("3000 sits on oltre", totalMatchesBudgetBands(3000, ["over-3000"]), true);
check("overage above 2000", budgetOverageTotal(2500, ["1000-2000"]), 500);
check("a cheaper venue is not over", budgetOverageTotal(500, ["1000-2000"]), 0);
check(
  "overage uses the highest selected ceiling",
  budgetOverageAboveSelectedMax(2500, ["to-1000", "1000-2000"]),
  500,
);
check(
  "a gap below the highest ceiling is not over the max",
  budgetOverageAboveSelectedMax(1500, ["to-1000", "2000-3000"]),
  0,
);
check(
  "an open top band has no ceiling overage",
  budgetOverageAboveSelectedMax(4000, ["over-3000"]),
  0,
);

const picked = normalizePartyCriteria({
  budgetBands: ["to-1000", "over-3000"],
});
check("stored bands stay", picked.budgetBands.join(","), "to-1000,over-3000");
const again = normalizePartyCriteria({ ...picked, guestCount: 40 });
check("another step keeps the bands", again.budgetBands.join(","), "to-1000,over-3000");
check("legacy single band is restored", normalizePartyCriteria({ budgetMin: 1000, budgetMax: 2000 }).budgetBands.join(","), "1000-2000");
check("no band stays empty", normalizePartyCriteria({}).budgetBands.length, 0);
check("merged span count", mergeBudgetBandSpans(["1000-2000", "2000-3000"]).length, 1);
check("split span count", mergeBudgetBandSpans(["to-1000", "over-3000"]).length, 2);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("budget bands ok");
