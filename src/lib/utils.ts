import { dateFromCalendarValue } from "@/lib/calendar-date";
import { applyVat } from "@/lib/vat";
import type { Location } from "@/types/location";

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Shared responsive width for app shell, pages, and bottom navigation */
export const APP_SHELL_WIDTH_CLASS =
  "w-full min-w-0 max-w-full overflow-x-clip sm:max-w-lg md:max-w-2xl lg:max-w-6xl";

/** Real platform shell: full width on phones, capped multi-column layout on desktop. */
export const PLATFORM_SHELL_WIDTH_CLASS =
  "w-full min-w-0 max-w-full overflow-x-clip lg:max-w-6xl";

export const MODAL_SAFE_BOTTOM_STYLE = {
  paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))",
} as const;

export const DISCOUNT_POPOVER_CLASS =
  "fixed inset-x-4 top-24 z-50 max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom,0px))] overflow-y-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:max-h-none sm:w-[min(100%,42rem)] sm:overflow-visible";

function dateLocale(locale: string) {
  const value = locale.toLowerCase();
  if (value === "en" || value.startsWith("en-")) return "en-GB";
  if (value === "it" || value.startsWith("it-")) return "it-IT";
  return locale;
}

export function formatDate(date: string | Date, locale = "it-IT"): string {
  const value = dateFromCalendarValue(date);
  if (!value) return "Data non disponibile";

  return new Intl.DateTimeFormat(dateLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value);
}

export function formatCurrency(amount: number, locale = "it-IT"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safeAmount * 100) / 100;
  const hasCents = Math.abs(rounded - Math.round(rounded)) > 0.001;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(rounded);
}

export function getLocationPricePresentation(
  location: Pick<
    Location,
    | "hourlyPrice"
    | "capacity"
    | "includedServices"
    | "priceModel"
    | "eventPrice"
    | "personPrice"
    | "priceBadge"
    | "vatRate"
  >,
) {
  const hasAllInclusiveServices = location.includedServices.some((service) =>
    /menu|bar|catering|buffet|all.?inclusive/i.test(service),
  );
  const model = location.priceModel ?? (hasAllInclusiveServices ? "person" : "event");

  if (model === "person") {
    const estimatedPersonPrice =
      location.personPrice ??
      Math.max(
        18,
        Math.round((location.hourlyPrice * 4) / Math.max(20, location.capacity)),
      );

    return {
      eyebrow: "Da",
      price: formatCurrency(applyVat(estimatedPersonPrice, location.vatRate)),
      unit: "/ Invitato",
      badge: location.priceBadge ?? "Prezzo stimato a invitato",
    };
  }

  return {
    eyebrow: "A partire da",
    price: formatCurrency(
      applyVat(location.eventPrice ?? location.hourlyPrice * 4, location.vatRate),
    ),
    unit: "/ Evento",
    badge: location.priceBadge ?? "Tariffa a serata",
  };
}
