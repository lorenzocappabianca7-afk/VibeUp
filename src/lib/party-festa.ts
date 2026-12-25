import { parseIsoDate } from "@/lib/calendar-date";
import { includedPartyServices, partyServiceLabel } from "@/lib/included-party-services";
import type { AvailabilityRequest } from "@/types/availability-request";
import type { BookedService, UserEvent } from "@/types/event";
import type { Location } from "@/types/location";
import {
  PARTY_SERVICE_OPTIONS,
  type PartyServicePick,
} from "@/types/party-criteria";

export type PartyLocationStatus = "pending" | "confirmed" | "proposal";

export interface PartyServiceRow {
  id: PartyServicePick;
  label: string;
  included: boolean;
  chosenName: string | null;
  skipped: boolean;
}

export interface PartyView {
  id: string;
  kind: "event" | "request";
  title: string;
  date: string;
  time: string;
  endTime: string;
  guestCount: number;
  locationId: string;
  locationName: string;
  city: string;
  imageUrl: string;
  locationStatus: PartyLocationStatus;
  services: PartyServiceRow[];
  total: number;
  checklistCheckedIds: string[];
}

export interface PartyTodoItem {
  id: string;
  label: string;
  when: string;
}

function addDays(iso: string, days: number) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDeadline(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

function deadlineLabel(iso: string) {
  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (iso < todayIso) return "Da fare ora";
  return `Entro il ${formatDeadline(iso)}`;
}

export function partyTodos(date: string, services: PartyServiceRow[]): PartyTodoItem[] {
  const photographer = services.find((item) => item.id === "photographer");
  const items: PartyTodoItem[] = [
    { id: "location", label: "Scegli la location", when: "Fatto" },
  ];
  if (photographer && !photographer.included) {
    items.push({
      id: "photographer",
      label: "Scegli il fotografo",
      when: deadlineLabel(addDays(date, -49)),
    });
  }
  items.push(
    {
      id: "invites",
      label: "Manda gli inviti agli amici",
      when: deadlineLabel(addDays(date, -28)),
    },
    {
      id: "guest-count",
      label: "Conferma il numero di ospiti al locale",
      when: deadlineLabel(addDays(date, -14)),
    },
    {
      id: "allergies",
      label: "Raccogli allergie e intolleranze",
      when: deadlineLabel(addDays(date, -7)),
    },
  );
  return items;
}

export const PARTY_TIPS = [
  "Chiedi al locale fino a che ora può andare la musica.",
  "Se c’è un giardino, chiedi un piano B coperto in caso di pioggia.",
  "Arriva 30 minuti prima per foto, consegne e check-in.",
  "Prepara una playlist di riserva e un caricabatterie.",
] as const;

function locationStatusFromRequest(
  request: AvailabilityRequest,
): PartyLocationStatus {
  if (request.status === "pending_user_review_proposal") return "proposal";
  if (
    request.status === "pending_user_confirm" ||
    request.status === "pending_deposit_payment" ||
    request.status === "confirmed"
  ) {
    return "confirmed";
  }
  return "pending";
}

function servicePickFromBooked(service: BookedService): PartyServicePick | null {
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

function rowsFromServices(
  services: BookedService[],
  location: Location | undefined,
  skipped: string[],
): PartyServiceRow[] {
  const included = new Set(
    location ? includedPartyServices(location) : [],
  );
  const wanted = new Set<PartyServicePick>();
  for (const id of included) wanted.add(id);
  for (const service of services) {
    const pick = servicePickFromBooked(service);
    if (pick) wanted.add(pick);
  }
  return PARTY_SERVICE_OPTIONS.filter((option) => wanted.has(option.id)).map(
    (option) => {
      const booked = services.find(
        (service) => servicePickFromBooked(service) === option.id,
      );
      const isIncluded = included.has(option.id);
      const chosen =
        booked &&
        booked.providerName &&
        booked.providerName !== "Da scegliere" &&
        !isIncluded
          ? booked.providerName
          : null;
      return {
        id: option.id,
        label: partyServiceLabel(option.id, "it"),
        included: isIncluded,
        chosenName: isIncluded ? "Incluso nella location" : chosen,
        skipped: skipped.includes(option.id),
      };
    },
  );
}

export function partyFromEvent(
  event: UserEvent,
  extras: {
    skipped?: string[];
    picks?: Record<string, { name: string; price: number }>;
  } = {},
  catalogLocation?: Location,
): PartyView {
  const location = catalogLocation;
  const services = [...event.services];
  for (const [pick, choice] of Object.entries(extras.picks ?? {})) {
    const category =
      pick === "photographer"
        ? "photographer"
        : pick === "bakery"
          ? "bakery"
          : pick === "security"
            ? "security"
            : pick === "catering"
              ? "catering"
              : pick === "decorations"
                ? "decorations"
                : "dj";
    const index = services.findIndex(
      (service) => servicePickFromBooked(service) === pick,
    );
    const next: BookedService = {
      id: `pick-${pick}`,
      category,
      name: choice.name,
      providerName: choice.name,
      status: "pending",
      amountPaid: choice.price,
    };
    if (index >= 0) services[index] = next;
    else services.push(next);
  }
  return {
    id: event.id,
    kind: "event",
    title: event.title,
    date: event.date,
    time: event.time,
    endTime: event.endTime ?? "",
    guestCount: event.guestCount,
    locationId: event.locationId ?? "",
    locationName: event.locationName,
    city: event.city,
    imageUrl: location?.imageUrl ?? "",
    locationStatus: "confirmed",
    services: rowsFromServices(services, location, extras.skipped ?? []),
    total: event.totalCost ?? 0,
    checklistCheckedIds: event.checklistCheckedIds ?? [],
  };
}

export function partyFromRequest(
  request: AvailabilityRequest,
  extras: {
    skipped?: string[];
    checklist?: string[];
    picks?: Record<string, { name: string; price: number }>;
  } = {},
  catalogLocation?: Location,
): PartyView {
  const payload = request.eventPayload;
  const location = catalogLocation;
  const services = [...payload.services];
  for (const [pick, choice] of Object.entries(extras.picks ?? {})) {
    const category =
      pick === "photographer"
        ? "photographer"
        : pick === "bakery"
          ? "bakery"
          : pick === "security"
            ? "security"
            : pick === "catering"
              ? "catering"
              : pick === "decorations"
                ? "decorations"
                : "dj";
    const index = services.findIndex(
      (service) => servicePickFromBooked(service) === pick,
    );
    const next: BookedService = {
      id: `pick-${pick}`,
      category,
      name: choice.name,
      providerName: choice.name,
      status: "pending",
      amountPaid: choice.price,
    };
    if (index >= 0) services[index] = next;
    else services.push(next);
  }
  const extraTotal = Object.values(extras.picks ?? {}).reduce(
    (sum, item) => sum + item.price,
    0,
  );
  const proposal =
    request.status === "pending_user_review_proposal"
      ? request.managerProposedDates?.[0]
      : null;
  return {
    id: request.id,
    kind: "request",
    title: payload.title,
    date: proposal?.date || payload.date,
    time: proposal?.time || payload.time,
    endTime: proposal?.endTime || payload.endTime,
    guestCount: payload.guestCount,
    locationId: payload.locationId,
    locationName: request.locationName,
    city: payload.city,
    imageUrl: location?.imageUrl ?? "",
    locationStatus: locationStatusFromRequest(request),
    services: rowsFromServices(services, location, extras.skipped ?? []),
    total:
      (typeof request.managerProposedPrice === "number" &&
      request.status === "pending_user_review_proposal"
        ? request.managerProposedPrice
        : (payload.totalCost ?? 0)) + extraTotal,
    checklistCheckedIds: extras.checklist ?? [],
  };
}

export function locationStatusLabel(status: PartyLocationStatus) {
  if (status === "confirmed") return "Confermata";
  if (status === "proposal") return "Nuova proposta del locale";
  return "In attesa del locale";
}

export function nextPartyStep(party: PartyView) {
  if (party.locationStatus !== "confirmed") return "il locale";
  const next = party.services.find(
    (service) => !service.included && !service.chosenName && !service.skipped,
  );
  if (!next) return "";
  if (next.id === "photographer") return "il fotografo";
  if (next.id === "dj") return "il DJ";
  if (next.id === "bakery") return "la torta";
  return next.label.toLowerCase();
}

export function partyReadyCount(party: PartyView) {
  const locationReady = party.locationStatus === "confirmed" ? 1 : 0;
  const serviceReady = party.services.filter(
    (service) => service.included || service.chosenName || service.skipped,
  ).length;
  return {
    ready: locationReady + serviceReady,
    total: 1 + party.services.length,
  };
}
