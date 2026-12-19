import { parseIsoDate } from "@/lib/calendar-date";
import {
  clampDrinksPerInvitee,
  DEFAULT_DRINKS_PER_INVITEE,
  type DrinkPackageMode,
} from "@/lib/drinks-quote";
import type { ExtraServiceId } from "@/types/location";

export const MAX_PARTY_DATES = 5;

export const PARTY_SERVICE_PICKS = [
  "dj",
  "photographer",
  "bakery",
  "security",
  "catering",
  "decorations",
] as const;

export type PartyServicePick = (typeof PARTY_SERVICE_PICKS)[number];

export const PARTY_SERVICE_OPTIONS: { id: PartyServicePick; label: string }[] = [
  { id: "dj", label: "DJ" },
  { id: "photographer", label: "Fotografo" },
  { id: "bakery", label: "Torta" },
  { id: "security", label: "Security" },
  { id: "catering", label: "Catering" },
  { id: "decorations", label: "Decorazioni" },
];

export const PARTY_BUDGET_BANDS: {
  id: string;
  label: string;
  min: number;
  max: number | null;
}[] = [
  { id: "to-1000", label: "fino a 1.000 €", min: 0, max: 1000 },
  { id: "1000-2000", label: "1.000–2.000 €", min: 1000, max: 2000 },
  { id: "2000-3000", label: "2.000–3.000 €", min: 2000, max: 3000 },
  { id: "over-3000", label: "oltre 3.000 €", min: 3000, max: null },
];

export function partyBudgetBand(min: number | null, max: number | null) {
  return (
    PARTY_BUDGET_BANDS.find((band) => band.min === (min ?? 0) && band.max === max) ??
    PARTY_BUDGET_BANDS[1]
  );
}

const BUDGET_BAND_IDS = new Set(PARTY_BUDGET_BANDS.map((band) => band.id));
const BUDGET_EDGE = 0.009;

export function budgetBandsInOrder(ids: readonly string[]) {
  const picked = new Set(ids);
  return PARTY_BUDGET_BANDS.filter((band) => picked.has(band.id));
}

/** A venue total is inside a band when it sits on either edge as well. */
export function totalMatchesBudgetBand(
  total: number,
  band: { min: number; max: number | null },
) {
  if (total + BUDGET_EDGE < band.min) return false;
  if (band.max == null) return true;
  return total <= band.max + BUDGET_EDGE;
}

export function totalMatchesBudgetBands(total: number, ids: readonly string[]) {
  const bands = budgetBandsInOrder(ids);
  if (bands.length === 0) return false;
  return bands.some((band) => totalMatchesBudgetBand(total, band));
}

export interface BudgetBandSpan {
  min: number;
  max: number | null;
}

/** Neighbouring bands become one interval. A gap stays as separate spans. */
export function mergeBudgetBandSpans(ids: readonly string[]): BudgetBandSpan[] {
  const spans: BudgetBandSpan[] = [];
  for (const band of budgetBandsInOrder(ids)) {
    const last = spans[spans.length - 1];
    const touches = last != null && last.max != null && band.min <= last.max + BUDGET_EDGE;
    if (!last || (!touches && last.max != null)) {
      spans.push({ min: band.min, max: band.max });
      continue;
    }
    last.max =
      last.max == null || band.max == null ? null : Math.max(last.max, band.max);
  }
  return spans;
}

/**
 * Euros above the nearest selected ceiling, when the total is outside every band.
 * A cheaper venue returns 0: it is outside, but not "over".
 */
/** Euros above the highest selected ceiling. Open-ended bands have no ceiling. */
export function budgetOverageAboveSelectedMax(
  total: number,
  ids: readonly string[],
) {
  const bands = budgetBandsInOrder(ids);
  if (bands.length === 0) return 0;
  if (bands.some((band) => band.max == null)) return 0;
  const ceiling = Math.max(...bands.map((band) => band.max as number));
  const over = total - ceiling;
  return over > BUDGET_EDGE ? over : 0;
}

export function budgetOverageTotal(total: number, ids: readonly string[]) {
  const bands = budgetBandsInOrder(ids);
  let nearest = Number.POSITIVE_INFINITY;
  let overage = 0;
  for (const band of bands) {
    if (totalMatchesBudgetBand(total, band)) return 0;
    if (total + BUDGET_EDGE < band.min) {
      const gap = band.min - total;
      if (gap < nearest) {
        nearest = gap;
        overage = 0;
      }
      continue;
    }
    if (band.max != null && total > band.max + BUDGET_EDGE) {
      const gap = total - band.max;
      if (gap < nearest) {
        nearest = gap;
        overage = gap;
      }
    }
  }
  return overage;
}

/** How far a total sits from the nearest selected band. Inside is 0. */
export function budgetDistanceTotal(total: number, ids: readonly string[]) {
  const bands = budgetBandsInOrder(ids);
  let nearest = Number.POSITIVE_INFINITY;
  for (const band of bands) {
    if (totalMatchesBudgetBand(total, band)) return 0;
    if (total + BUDGET_EDGE < band.min) nearest = Math.min(nearest, band.min - total);
    else if (band.max != null) nearest = Math.min(nearest, total - band.max);
  }
  return nearest;
}

function readBudgetBandIds(
  value: Partial<PartyCriteria> | null | undefined,
  min: number | null,
  max: number | null,
) {
  if (Array.isArray(value?.budgetBands)) {
    const picked: string[] = [];
    for (const item of value.budgetBands) {
      if (typeof item !== "string" || !BUDGET_BAND_IDS.has(item) || picked.includes(item)) continue;
      picked.push(item);
    }
    return budgetBandsInOrder(picked).map((band) => band.id);
  }
  if (min == null && max == null) return [];
  const match = PARTY_BUDGET_BANDS.find((band) => band.min === (min ?? 0) && band.max === max);
  return match ? [match.id] : [];
}

function spanFromBudgetBands(ids: readonly string[]) {
  const bands = budgetBandsInOrder(ids);
  if (bands.length === 0) return { budgetMin: null, budgetMax: null };
  const budgetMin = Math.min(...bands.map((band) => band.min));
  const open = bands.some((band) => band.max == null);
  const budgetMax = open ? null : Math.max(...bands.map((band) => band.max ?? 0));
  return { budgetMin, budgetMax };
}

export const PARTY_EXTRA_SERVICE_OPTIONS: {
  id: ExtraServiceId;
  label: string;
  hint: string;
}[] = [
  { id: "dj", label: "DJ", hint: "Musica e console del locale" },
  { id: "photographer", label: "Fotografo", hint: "Foto e video del locale" },
  { id: "decorations", label: "Decorazioni", hint: "Allestimenti del locale" },
  { id: "catering", label: "Catering", hint: "Buffet e food del locale" },
  { id: "bakery", label: "Torta", hint: "Pasticceria del locale" },
];

function isDrinkMode(value: unknown): value is DrinkPackageMode {
  return value === "none" || value === "per_invitee" || value === "open_bar";
}

/** Shown under venue date filters: more options help the manager approve one. */
export const PARTY_DATES_MANAGER_HINT =
  "Più date scegli, più è probabile che il gestore ne approvi una.";

export interface PartyCriteria {
  /** Discrete preferred dates (ISO `YYYY-MM-DD`), max `MAX_PARTY_DATES`. */
  dates: string[];
  /** First selected date — kept for location query fallbacks. */
  dateFrom: string | null;
  /** Last selected date — kept for location query fallbacks. */
  dateTo: string | null;
  guestCount: number | null;
  /** Selected price-band ids, in catalog order. Empty until the guest picks one. */
  budgetBands: string[];
  budgetMin: number | null;
  budgetMax: number | null;
  /** Services the guest wants already included in the venue price. */
  partyServices: PartyServicePick[];
  wantedServices: ExtraServiceId[];
  drinkMode: DrinkPackageMode;
  drinksPerInvitee: number;
  freeText: string;
}

export const emptyPartyCriteria: PartyCriteria = {
  dates: [],
  dateFrom: null,
  dateTo: null,
  guestCount: null,
  budgetBands: [],
  budgetMin: null,
  budgetMax: null,
  partyServices: [],
  wantedServices: [],
  drinkMode: "none",
  drinksPerInvitee: DEFAULT_DRINKS_PER_INVITEE,
  freeText: "",
};

const PARTY_SERVICE_IDS = new Set<string>(PARTY_SERVICE_PICKS);

function normalizePartyServices(value: unknown): PartyServicePick[] {
  if (!Array.isArray(value)) return [];
  const picked: PartyServicePick[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !PARTY_SERVICE_IDS.has(item)) continue;
    const id = item as PartyServicePick;
    if (!picked.includes(id)) picked.push(id);
  }
  return picked;
}

export function normalizePartyDates(dates: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const value of dates) {
    const parsed = parseIsoDate(value);
    if (!parsed) continue;
    unique.add(parsed.iso);
  }
  return [...unique].sort().slice(0, MAX_PARTY_DATES);
}

export function syncPartyDateRange(dates: readonly string[]): {
  dates: string[];
  dateFrom: string | null;
  dateTo: string | null;
} {
  const next = normalizePartyDates(dates);
  return {
    dates: next,
    dateFrom: next[0] ?? null,
    dateTo: next[next.length - 1] ?? null,
  };
}

export function normalizePartyCriteria(
  value: Partial<PartyCriteria> | null | undefined,
): PartyCriteria {
  const dates = normalizePartyDates(
    value?.dates?.length
      ? value.dates
      : [value?.dateFrom, value?.dateTo].filter(
          (item): item is string => typeof item === "string" && item.length > 0,
        ),
  );
  const range = syncPartyDateRange(dates);
  const guestCount =
    typeof value?.guestCount === "number" && Number.isFinite(value.guestCount)
      ? value.guestCount
      : null;
  const rawBudgetMin =
    typeof value?.budgetMin === "number" && Number.isFinite(value.budgetMin)
      ? value.budgetMin
      : null;
  const rawBudgetMax =
    typeof value?.budgetMax === "number" && Number.isFinite(value.budgetMax)
      ? value.budgetMax
      : null;
  const explicitBands = Array.isArray(value?.budgetBands);
  const budgetBands = readBudgetBandIds(value, rawBudgetMin, rawBudgetMax);
  const span = spanFromBudgetBands(budgetBands);
  const useSpan = explicitBands || budgetBands.length > 0;

  return {
    ...range,
    guestCount,
    budgetBands,
    budgetMin: useSpan ? span.budgetMin : rawBudgetMin,
    budgetMax: useSpan ? span.budgetMax : rawBudgetMax,
    partyServices: normalizePartyServices(value?.partyServices),
    // Venue add-ons are incomplete across the catalog, so they never filter search.
    wantedServices: [],
    drinkMode: isDrinkMode(value?.drinkMode) ? value.drinkMode : "none",
    drinksPerInvitee: clampDrinksPerInvitee(
      typeof value?.drinksPerInvitee === "number"
        ? value.drinksPerInvitee
        : DEFAULT_DRINKS_PER_INVITEE,
    ),
    freeText: typeof value?.freeText === "string" ? value.freeText : "",
  };
}

export function partyCriteriaHasHardFilters(criteria: PartyCriteria): boolean {
  return Boolean(
    criteria.guestCount ||
      criteria.budgetBands.length > 0 ||
      criteria.budgetMin ||
      criteria.budgetMax ||
      criteria.dates.length > 0 ||
      criteria.dateFrom ||
      criteria.dateTo,
  );
}

export function partyCriteriaHasAny(criteria: PartyCriteria): boolean {
  return (
    partyCriteriaHasHardFilters(criteria) ||
    criteria.freeText.trim().length > 0 ||
    criteria.drinkMode !== "none"
  );
}

export function partyCriteriaRankingText(criteria: PartyCriteria): string {
  return criteria.freeText;
}
