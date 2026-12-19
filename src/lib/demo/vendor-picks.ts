import { resolveDemoCatalogLocation } from "@/lib/demo/book";
import { CUSTOM_VENUE_ID } from "@/lib/demo/custom-venue";
import { saveDemoSubmission } from "@/lib/demo/submissions";
import { readDemoSession } from "@/lib/demo/session";
import { demoVenueIncludesPartyService } from "@/lib/demo/venue-party-services";
import type { DemoVendorKind, DemoVendorProfile } from "@/lib/demo/vendor-profiles";
import type { ManagedListing } from "@/types/admin";
import type { DemoChosenLocation } from "@/types/demo";

export const DEMO_VENDOR_PICKS_KEY = "vibeup-demo-vendor-picks-v1";
export const DEMO_VENDOR_PICKS_EVENT = "vibeup-demo-vendor-picks";

export type DemoVendorOutcomeKind =
  | "chosen"
  | "included"
  | "outside"
  | "uninterested";

export interface DemoVendorOutcome {
  kind: DemoVendorOutcomeKind;
  name?: string;
  price?: number;
  profileId?: string;
}

export interface DemoVendorPicks {
  sessionId: string;
  started: boolean;
  dj?: DemoVendorOutcome;
  photographer?: DemoVendorOutcome;
}

function readRaw(): DemoVendorPicks | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.sessionStorage.getItem(DEMO_VENDOR_PICKS_KEY) ??
      window.localStorage.getItem(DEMO_VENDOR_PICKS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const row = parsed as DemoVendorPicks;
    if (!row.sessionId) return null;
    return row;
  } catch {
    return null;
  }
}

function writeRaw(row: DemoVendorPicks) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(row);
  try {
    window.sessionStorage.setItem(DEMO_VENDOR_PICKS_KEY, raw);
  } catch {
    /* private mode */
  }
  try {
    window.localStorage.setItem(DEMO_VENDOR_PICKS_KEY, raw);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(DEMO_VENDOR_PICKS_EVENT));
}

export function readDemoVendorPicks(sessionId: string): DemoVendorPicks | null {
  const row = readRaw();
  return row && row.sessionId === sessionId ? row : null;
}

export function clearDemoVendorPicks() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DEMO_VENDOR_PICKS_KEY);
  } catch {
    /* private mode */
  }
  try {
    window.localStorage.removeItem(DEMO_VENDOR_PICKS_KEY);
  } catch {
    /* private mode */
  }
}

export function demoVendorAdminLabel(outcome: DemoVendorOutcome | undefined) {
  if (!outcome) return "";
  if (outcome.kind === "chosen") return `scelto: ${outcome.name ?? ""}`.trim();
  if (outcome.kind === "included") return "incluso nella location";
  if (outcome.kind === "outside") return "fuori da VibeUp";
  return "non interessato";
}

function persistAdmin(row: DemoVendorPicks) {
  const session = readDemoSession();
  if (!session || session.id !== row.sessionId) return;
  void saveDemoSubmission({
    id: session.id,
    payload: {
      djOutcome: demoVendorAdminLabel(row.dj) || null,
      photographerOutcome: demoVendorAdminLabel(row.photographer) || null,
    },
    optional: true,
  }).catch(() => undefined);
}

export function writeDemoVendorPicks(row: DemoVendorPicks) {
  writeRaw(row);
  persistAdmin(row);
}

export function startDemoVendorFlow(sessionId: string) {
  const current = readDemoVendorPicks(sessionId) ?? {
    sessionId,
    started: true,
  };
  writeDemoVendorPicks({ ...current, sessionId, started: true });
}

export function recordDemoVendorOutcome(
  sessionId: string,
  kind: DemoVendorKind,
  outcome: DemoVendorOutcome,
) {
  const current = readDemoVendorPicks(sessionId) ?? {
    sessionId,
    started: true,
  };
  writeDemoVendorPicks({
    ...current,
    sessionId,
    started: true,
    [kind]: outcome,
  });
}

export function chosenDemoVendor(
  sessionId: string,
  kind: DemoVendorKind,
): DemoVendorOutcome | null {
  const outcome = readDemoVendorPicks(sessionId)?.[kind];
  return outcome?.kind === "chosen" ? outcome : null;
}

export function demoLocationIncludesVendor(
  location: DemoChosenLocation | null | undefined,
  kind: DemoVendorKind,
  listings: readonly ManagedListing[] = [],
) {
  if (!location || location.id === CUSTOM_VENUE_ID) return false;
  const catalog = resolveDemoCatalogLocation(location.id, [...listings]);
  return catalog ? demoVenueIncludesPartyService(catalog, kind) : false;
}

export function nextDemoVendorKind(
  sessionId: string,
  location: DemoChosenLocation | null | undefined,
  listings: readonly ManagedListing[] = [],
): DemoVendorKind | null {
  const picks = readDemoVendorPicks(sessionId);
  if (!picks?.dj && !demoLocationIncludesVendor(location, "dj", listings)) {
    return "dj";
  }
  if (
    !picks?.photographer &&
    !demoLocationIncludesVendor(location, "photographer", listings)
  ) {
    return "photographer";
  }
  return null;
}

export function demoVendorHref(kind: DemoVendorKind) {
  return kind === "dj" ? "/demo/dj" : "/demo/photographer";
}

export function recordIncludedDemoVendors(
  sessionId: string,
  location: DemoChosenLocation | null | undefined,
  listings: readonly ManagedListing[] = [],
) {
  if (demoLocationIncludesVendor(location, "dj", listings)) {
    const current = readDemoVendorPicks(sessionId);
    if (!current?.dj) {
      recordDemoVendorOutcome(sessionId, "dj", { kind: "included" });
    }
  }
  if (demoLocationIncludesVendor(location, "photographer", listings)) {
    const current = readDemoVendorPicks(sessionId);
    if (!current?.photographer) {
      recordDemoVendorOutcome(sessionId, "photographer", { kind: "included" });
    }
  }
}

export function demoVendorSkipOutcome(
  selected: boolean,
): DemoVendorOutcome {
  return { kind: selected ? "outside" : "uninterested" };
}

export function demoVendorChosenOutcome(
  profile: DemoVendorProfile,
): DemoVendorOutcome {
  return {
    kind: "chosen",
    name: profile.name,
    price: profile.price,
    profileId: profile.id,
  };
}
