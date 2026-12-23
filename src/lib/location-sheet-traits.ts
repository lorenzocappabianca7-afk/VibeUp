import { hoursLabel, outdoorLabel } from "@/lib/scopri-location-label";
import type { Location } from "@/types/location";

export interface LocationSheetTrait {
  id: string;
  label: string;
  value: string;
}

function blob(location: Location) {
  return [
    ...(location.characteristics ?? []),
    ...location.includedServices,
    ...(location.availableServices ?? []).map((service) => service.name),
  ]
    .join(" · ")
    .toLowerCase();
}

function exclusiveLabel(location: Location): string | null {
  const text = blob(location);
  if (/non in esclusiva|uso condiviso|condivis/.test(text)) return "No";
  if (/in esclusiva|uso esclusivo|location esclusiva|intera location/.test(text)) {
    return "Sì";
  }
  return null;
}

function audioLightsLabel(location: Location): string | null {
  const included = [
    ...location.includedServices,
    ...(location.availableServices ?? [])
      .filter((service) => service.pricing.type === "included")
      .map((service) => service.name),
  ]
    .join(" · ")
    .toLowerCase();
  if (/audio|luci|impianto|console|casse/.test(included)) return "Inclusi";
  const paid = (location.availableServices ?? []).some(
    (service) =>
      service.pricing.type !== "included" &&
      /audio|luci|impianto|console/.test(service.name.toLowerCase()),
  );
  if (paid) return "A parte";
  return null;
}

function foodLabel(location: Location): string | null {
  const text = blob(location);
  if (/aperitivo/.test(text)) return "Aperitivo";
  if (/(^|[^a-z])cena([^a-z]|$)|buffet/.test(text)) return "Cena";
  if (/catering|cucina/.test(text)) return "Cucina";
  if (/menu/.test(text)) return "Menu";
  return null;
}

function parkingLabel(location: Location): string | null {
  const text = blob(location);
  if (/parcheggio privato/.test(text)) return "Privato";
  if (/parcheggio/.test(text)) return "Sì";
  const spots = location.technicalDetails?.parkingSpots ?? 0;
  if (spots > 0) return `${spots} posti`;
  return null;
}

function ask(value: string | null) {
  return value?.trim() ? value : "Da chiedere";
}

/** Six traits on the platform location sheet. Missing catalog data stays "Da chiedere". */
export function locationSheetTraits(location: Location): LocationSheetTrait[] {
  return [
    { id: "outdoor", label: "Area esterna", value: ask(outdoorLabel(location)) },
    { id: "hours", label: "Fino a che ora", value: ask(hoursLabel(location)) },
    { id: "exclusive", label: "In esclusiva", value: ask(exclusiveLabel(location)) },
    { id: "audio", label: "Audio e luci", value: ask(audioLightsLabel(location)) },
    { id: "food", label: "Cibo", value: ask(foodLabel(location)) },
    { id: "parking", label: "Parcheggio", value: ask(parkingLabel(location)) },
  ];
}

export function locationSheetClosingTime(location: Location) {
  return hoursLabel(location);
}
