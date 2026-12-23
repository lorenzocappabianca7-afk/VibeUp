import { partyServiceLabel } from "@/lib/included-party-services";
import type { BookedService } from "@/types/event";
import type { PartyServicePick } from "@/types/party-criteria";

function pickFromBooked(service: BookedService): PartyServicePick | null {
  if (service.category === "dj") return "dj";
  if (service.category === "photographer") return "photographer";
  if (service.category === "bakery") return "bakery";
  if (service.category === "security") return "security";
  if (service.category === "catering" || service.category === "menu") {
    return "catering";
  }
  if (service.category === "decorations") return "decorations";
  return null;
}

function isIncludedService(service: BookedService) {
  return (
    service.status === "confirmed" ||
    /incluso/i.test(`${service.name} ${service.providerName}`)
  );
}

/** Same labels the venue sheet uses: "DJ incluso", "Fotografo a parte". */
export function requestServiceLines(
  services: readonly BookedService[] | undefined,
): string[] {
  const lines: string[] = [];
  const seen = new Set<PartyServicePick>();
  for (const service of services ?? []) {
    const pick = pickFromBooked(service);
    if (!pick || seen.has(pick)) continue;
    seen.add(pick);
    const label = partyServiceLabel(pick, "it");
    lines.push(isIncludedService(service) ? `${label} incluso` : `${label} a parte`);
  }
  return lines;
}
