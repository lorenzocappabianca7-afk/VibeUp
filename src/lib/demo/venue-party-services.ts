import { includedPartyServices } from "@/lib/included-party-services";
import type { Location } from "@/types/location";
import {
  PARTY_SERVICE_PICKS,
  type PartyServicePick,
} from "@/types/party-criteria";

/**
 * Party services the quote already includes, when the catalog line does not
 * name them. A priced add-on (DJ, catering, cake) stays out of this list.
 */
const DEMO_INCLUDED: Partial<Record<string, readonly PartyServicePick[]>> = {
  "loc-vittorina": ["decorations"],
  "loc-castello-della-rovere": ["photographer", "security"],
  "loc-villa-sassi": ["photographer"],
  "loc-spazio-nuvola-9": ["decorations"],
  "loc-palazzo-ceriana": ["photographer"],
  "loc-castello-di-montaldo": ["photographer"],
};

type PartyLocation = Pick<Location, "id" | "includedServices" | "availableServices">;

export function demoIncludedPartyServiceIds(location: PartyLocation): PartyServicePick[] {
  const extra = new Set(DEMO_INCLUDED[location.id] ?? []);
  return PARTY_SERVICE_PICKS.filter(
    (id) => extra.has(id) || includedPartyServices(location, [id]).includes(id),
  );
}

export function demoVenueIncludesPartyService(
  location: PartyLocation,
  serviceId: PartyServicePick,
) {
  return demoIncludedPartyServiceIds(location).includes(serviceId);
}
