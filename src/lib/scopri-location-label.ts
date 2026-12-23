import type { Location } from "@/types/location";

const OUTDOOR_TRAITS = [
  "Giardino",
  "Parco",
  "Esterno",
  "Terrazza",
  "Corte",
  "Veranda",
] as const;

export function outdoorLabel(location: Location): string | null {
  const traits = location.characteristics ?? [];
  const hit = OUTDOOR_TRAITS.find((trait) => traits.includes(trait));
  if (hit) return hit;
  if (location.technicalDetails?.outdoorArea) return "Area esterna";
  const included = location.includedServices.join(" ").toLowerCase();
  if (/area esterna|spazio all.?aperto|parco|giardino|terrazza|veranda/.test(included)) {
    return "Area esterna";
  }
  return null;
}

export function hoursLabel(location: Location): string | null {
  const blob = location.includedServices.join(" · ");
  const closing = blob.match(/chiusura alle\s+(\d{1,2}[:.]\d{2})/i);
  if (closing) return closing[1].replace(".", ":");
  const until = blob.match(/fino alle\s+(\d{1,2}[:.]\d{2})/i);
  if (until) return until[1].replace(".", ":");
  const range = blob.match(/\d{1,2}[:.]\d{2}\s*[–-]\s*(\d{1,2}[:.]\d{2})/);
  if (range) return range[1].replace(".", ":");
  return null;
}

/** Photo badge parts: outdoor area and closing time, when the catalog has them. */
export function scopriLocationBadgeParts(location: Location): {
  outdoor: string | null;
  until: string | null;
} {
  return {
    outdoor: outdoorLabel(location),
    until: hoursLabel(location),
  };
}
