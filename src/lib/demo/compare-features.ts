import type { Location } from "@/types/location";

/**
 * Demo Compare: six venue traits, mapped in one place from catalog text.
 * Update the patterns here when real venue data arrives.
 */

export const DEMO_COMPARE_FEATURE_ROWS = [
  { id: "outdoor", label: "Area esterna" },
  { id: "until", label: "Fino a che ora" },
  { id: "exclusive", label: "Location in esclusiva" },
  { id: "audio", label: "Audio e luci" },
  { id: "food", label: "Cibo incluso" },
  { id: "parking", label: "Parcheggio" },
] as const;

export type DemoCompareFeatureId = (typeof DEMO_COMPARE_FEATURE_ROWS)[number]["id"];

export type DemoCompareFeatureValue =
  | { kind: "included" }
  | { kind: "missing" }
  | { kind: "unknown" }
  | { kind: "text"; text: string };

type CompareLocation = Pick<
  Location,
  | "includedServices"
  | "availableServices"
  | "characteristics"
  | "description"
  | "technicalDetails"
  | "priceBadge"
>;

function fold(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "'");
}

function includedLines(location: CompareLocation) {
  const extras = (location.availableServices ?? [])
    .filter((service) => service.pricing.type === "included")
    .map((service) => service.name);
  return [...location.includedServices, ...extras];
}

function paidLines(location: CompareLocation) {
  return (location.availableServices ?? [])
    .filter((service) => service.pricing.type !== "included")
    .map((service) => service.name);
}

function traitLines(location: CompareLocation) {
  return [
    ...includedLines(location),
    ...(location.characteristics ?? []),
    location.description ?? "",
  ];
}

function matchesAny(lines: readonly string[], pattern: RegExp) {
  return lines.some((line) => pattern.test(fold(line)));
}

function padTime(raw: string) {
  const [hours, minutes] = raw.replace(".", ":").split(":");
  return `${hours.padStart(2, "0")}:${minutes}`;
}

function closingTimes(lines: readonly string[]) {
  const found: string[] = [];
  for (const line of lines) {
    const text = fold(line);
    for (const match of text.matchAll(
      /(?:chiusura alle|fino alle|alle)\s*(\d{1,2}[:.]\d{2})/g,
    )) {
      found.push(padTime(match[1]));
    }
    for (const match of text.matchAll(
      /(\d{1,2}[:.]\d{2})\s*[–-]\s*(\d{1,2}[:.]\d{2})/g,
    )) {
      found.push(padTime(match[2]));
    }
  }
  return found;
}

function latestClosingTime(times: string[]) {
  if (times.length === 0) return null;
  const ranked = [...times].sort((left, right) => {
    const score = (value: string) => {
      const [hours, minutes] = value.split(":").map(Number);
      return (hours < 12 ? hours + 24 : hours) * 60 + minutes;
    };
    return score(right) - score(left);
  });
  return ranked[0] ?? null;
}

const OUTDOOR =
  /area esterna|spazio all'?aperto|all'?aperto|\bparco\b|\bgiardino\b|\bterrazza\b|\bveranda\b|\bcortile\b|\bcorte\b|\besterno\b/;
const OUTDOOR_NO = /senza (area )?esterna|nessuna area esterna|no outdoor/;
const EXCLUSIVE = /uso esclusivo|in esclusiva|\besclusiva\b|solo vostr/;
const EXCLUSIVE_NO = /non (in )?esclusiva|sala condivisa/;
const AUDIO = /impianto audio|\baudio\b|\bluci\b|\bbose\b|sound system/;
const AUDIO_GEAR = /luci e consolle|attrezzatura tecnica luci|impianto audio|\bluci\b/;
const FOOD_KITCHEN_ONLY = /cucina per|tavoli per il buffet/;
const FOOD_APERITIF = /aperitivo|apericena/;
const FOOD_BUFFET = /\bbuffet\b/;
const FOOD_DINNER = /\bcena\b|\bmenu\b|\bmenu di partenza\b|si cena/;
const FOOD_OTHER = /\bprimo\b|\bcatering\b|finger food|\btorta\b/;
const DRINKS_ONLY =
  /solo drink|bevande illimitate|\bbevande\b|\bconsumazione\b|\bvino\b|acqua e caffe|open bar|\bdrink\b/;
const PARKING = /parcheggio/;
const PARKING_NO = /senza parcheggio|nessun parcheggio|no parking/;

function foodLabel(lines: readonly string[]) {
  const foodLines = lines.filter((line) => !FOOD_KITCHEN_ONLY.test(fold(line)));
  if (matchesAny(foodLines, FOOD_DINNER)) return "Cena";
  if (matchesAny(foodLines, FOOD_BUFFET)) return "Buffet";
  if (matchesAny(foodLines, FOOD_APERITIF)) return "Aperitivo";
  if (matchesAny(foodLines, FOOD_OTHER)) return "Cena";
  return null;
}

function drinksIncluded(lines: readonly string[]) {
  return matchesAny(lines, DRINKS_ONLY);
}

function outdoorValue(location: CompareLocation): DemoCompareFeatureValue {
  if (location.technicalDetails?.outdoorArea === true) return { kind: "included" };
  if (matchesAny(traitLines(location), OUTDOOR)) return { kind: "included" };
  if (location.technicalDetails?.outdoorArea === false) return { kind: "missing" };
  if (matchesAny(traitLines(location), OUTDOOR_NO)) return { kind: "missing" };
  return { kind: "unknown" };
}

function untilValue(location: CompareLocation): DemoCompareFeatureValue {
  const time = latestClosingTime(
    closingTimes([...includedLines(location), location.description ?? ""]),
  );
  if (time) return { kind: "text", text: time };
  return { kind: "unknown" };
}

function exclusiveValue(location: CompareLocation): DemoCompareFeatureValue {
  if (matchesAny(traitLines(location), EXCLUSIVE)) return { kind: "included" };
  if (matchesAny(traitLines(location), EXCLUSIVE_NO)) return { kind: "missing" };
  return { kind: "unknown" };
}

function audioValue(location: CompareLocation): DemoCompareFeatureValue {
  if (matchesAny(includedLines(location), AUDIO)) return { kind: "included" };
  if (matchesAny(paidLines(location), AUDIO_GEAR)) return { kind: "missing" };
  return { kind: "unknown" };
}

function foodValue(location: CompareLocation): DemoCompareFeatureValue {
  const included = includedLines(location);
  const includedFood = foodLabel(included);
  if (includedFood) return { kind: "text", text: includedFood };
  const menu = foodLabel([location.priceBadge ?? ""]);
  if (menu) return { kind: "text", text: menu };
  if (drinksIncluded(included)) return { kind: "text", text: "Solo drink" };
  if (foodLabel(paidLines(location))) return { kind: "missing" };
  return { kind: "unknown" };
}

function parkingValue(location: CompareLocation): DemoCompareFeatureValue {
  if ((location.technicalDetails?.parkingSpots ?? 0) > 0) return { kind: "included" };
  if (matchesAny(traitLines(location), PARKING)) return { kind: "included" };
  if (matchesAny(traitLines(location), PARKING_NO)) return { kind: "missing" };
  return { kind: "unknown" };
}

export function demoCompareFeatureValue(
  location: CompareLocation,
  id: DemoCompareFeatureId,
): DemoCompareFeatureValue {
  if (id === "outdoor") return outdoorValue(location);
  if (id === "until") return untilValue(location);
  if (id === "exclusive") return exclusiveValue(location);
  if (id === "audio") return audioValue(location);
  if (id === "food") return foodValue(location);
  return parkingValue(location);
}

export function demoCompareFeatures(location: CompareLocation) {
  return DEMO_COMPARE_FEATURE_ROWS.map((row) => ({
    ...row,
    value: demoCompareFeatureValue(location, row.id),
  }));
}
