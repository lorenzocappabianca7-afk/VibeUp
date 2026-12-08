/**
 * Demo venue cards need both included services and services to add with VibeUp.
 */
import { PARTNER_LOCATIONS } from "../src/lib/catalog/partner-locations.ts";
import { demoIncludedPartyServiceIds } from "../src/lib/demo/venue-party-services.ts";
import { PARTY_SERVICE_PICKS } from "../src/types/party-criteria.ts";

const failures: string[] = [];

function check(label: string, actual: unknown, expected: unknown) {
  if (actual !== expected) {
    failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function included(id: string) {
  const location = PARTNER_LOCATIONS.find((item) => item.id === id);
  if (!location) {
    failures.push(`missing venue ${id}`);
    return [];
  }
  return demoIncludedPartyServiceIds(location);
}

const beach = included("loc-the-beach");
check("The Beach includes the DJ", beach.includes("dj"), true);
check("The Beach includes catering", beach.includes("catering"), true);
check("The Beach does not include a photographer", beach.includes("photographer"), false);

const villa = included("loc-villa-sassi");
check("Villa Sassi includes a photographer", villa.includes("photographer"), true);
check("Villa Sassi keeps the paid DJ out", villa.includes("dj"), false);

const docks = included("loc-spazio-docks");
check("Docks includes security", docks.includes("security"), true);
check("Docks includes decorations", docks.includes("decorations"), true);
check("Docks keeps the paid DJ out", docks.includes("dj"), false);

const montaldo = included("loc-castello-di-montaldo");
check("Montaldo includes the cake", montaldo.includes("bakery"), true);
check("Montaldo includes a photographer", montaldo.includes("photographer"), true);

const covered = new Set(PARTNER_LOCATIONS.flatMap((location) => demoIncludedPartyServiceIds(location)));
check("more than one service is included somewhere", covered.size >= 2, true);
const everyVenueHasAll = PARTNER_LOCATIONS.every(
  (location) => demoIncludedPartyServiceIds(location).length === PARTY_SERVICE_PICKS.length,
);
check("no venue includes every selected service", everyVenueHasAll, false);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("demo party services ok");
