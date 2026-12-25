"use client";

import { PlatformRequestSheet } from "@/components/location/platform-request-sheet";
import {
  ImageCarousel,
  uniqueImages,
} from "@/components/ui/image-carousel";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { calculateLocationDeposit } from "@/lib/booking-money";
import { calculateDrinksCost } from "@/lib/drinks-quote";
import { withAdminApp } from "@/lib/demo/shell";
import { pushHomeHref } from "@/lib/home-navigation";
import {
  includedPartyServices,
  partyServiceLabel,
} from "@/lib/included-party-services";
import { formatEuro } from "@/lib/locale/format";
import { calculateBookingQuote } from "@/lib/location";
import { buildLocationHref } from "@/lib/location-href";
import { locationSheetClosingTime, locationSheetTraits } from "@/lib/location-sheet-traits";
import {
  clearPendingAvailabilityDraft,
  readPendingAvailabilityDraft,
  writePendingAvailabilityDraft,
} from "@/lib/pending-availability-draft";
import { readQuoteSessionDraft, writeQuoteSessionDraft } from "@/lib/quote-session-draft";
import { parseSharedServiceIds } from "@/lib/quote-share";
import type { AvailabilityEventPayload } from "@/types/availability-request";
import { EXPLORE_GUEST_MIN, type Location } from "@/types/location";
import {
  normalizePartyDates,
  PARTY_SERVICE_PICKS,
  type PartyServicePick,
} from "@/types/party-criteria";
import {
  ArrowLeft,
  Clock3,
  GitCompareArrows,
  Heart,
  Lock,
  MapPin,
  ParkingCircle,
  Trees,
  UtensilsCrossed,
  Volume2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

interface PlatformLocationSheetProps {
  location: Location;
  preview?: boolean;
  initialQuoteContext?: {
    guestCount?: string;
    dateFrom?: string;
    dateTo?: string;
    dates?: string;
    startTime?: string;
    endTime?: string;
    services?: string;
    resume?: string;
  };
}

function partyServicesFromQuery(value?: string): PartyServicePick[] {
  const allowed = new Set<string>(PARTY_SERVICE_PICKS);
  return parseSharedServiceIds(value).filter((id): id is PartyServicePick =>
    allowed.has(id),
  );
}

const TRAIT_ICONS = {
  outdoor: Trees,
  hours: Clock3,
  exclusive: Lock,
  audio: Volume2,
  food: UtensilsCrossed,
  parking: ParkingCircle,
} as const;

const MAX_COMPARE_LOCATIONS = 3;

function parseGuestCount(queryValue?: string, criteriaValue?: number | null) {
  const fromQuery = Number(queryValue);
  if (Number.isFinite(fromQuery) && fromQuery >= 1) return Math.round(fromQuery);
  if (
    typeof criteriaValue === "number" &&
    Number.isFinite(criteriaValue) &&
    criteriaValue >= 1
  ) {
    return Math.round(criteriaValue);
  }
  return EXPLORE_GUEST_MIN;
}

export function PlatformLocationSheet({
  location,
  initialQuoteContext,
  preview = false,
}: PlatformLocationSheetProps) {
  const router = useRouter();
  const { lang, t } = useDemoLanguage();
  const { criteria } = usePartyCriteria();
  const {
    compareLocationIds,
    currentUser,
    favoriteLocationIds,
    isGuest,
    isStorageHydrated,
    removeCompareLocation,
    toggleCompareLocation,
    toggleFavoriteLocation,
  } = useAppState();
  const { sendAvailabilityRequest } = useAvailabilityRequests();

  const photos = useMemo(
    () => uniqueImages([location.imageUrl, ...(location.gallery ?? [])]),
    [location.gallery, location.imageUrl],
  );
  const [photoIndex, setPhotoIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [sentLocationName, setSentLocationName] = useState<string | null>(null);
  const [contactShareConsent, setContactShareConsent] = useState(false);
  const autoSendRef = useRef(false);
  const sendingRef = useRef(false);

  const incomingDates = useMemo(() => {
    return normalizePartyDates(
      (initialQuoteContext?.dates ?? "")
        .split(",")
        .concat(initialQuoteContext?.dateFrom ?? [])
        .concat(initialQuoteContext?.dateTo ?? []),
    );
  }, [
    initialQuoteContext?.dateFrom,
    initialQuoteContext?.dateTo,
    initialQuoteContext?.dates,
  ]);

  const closing = locationSheetClosingTime(location) ?? "02:00";
  const [date, setDate] = useState(
    incomingDates[0] ?? criteria.dates[0] ?? criteria.dateFrom ?? "",
  );
  const [startTime, setStartTime] = useState(
    initialQuoteContext?.startTime || "21:00",
  );
  const [endTime, setEndTime] = useState(
    initialQuoteContext?.endTime || closing,
  );
  const [guestCount, setGuestCount] = useState(
    parseGuestCount(initialQuoteContext?.guestCount, criteria.guestCount),
  );

  useEffect(() => {
    const pending = readPendingAvailabilityDraft();
    const draft = readQuoteSessionDraft();
    if (pending && pending.locationId === location.id) {
      if (pending.date) setDate(pending.date);
      setStartTime(pending.startTime);
      setEndTime(pending.endTime);
      setGuestCount(pending.guestCount);
      setContactShareConsent(pending.contactShareConsent);
      setRequestOpen(true);
      autoSendRef.current = pending.autoSend;
      return;
    }
    if (initialQuoteContext?.resume === "1") {
      setRequestOpen(true);
    }
    if (!incomingDates[0] && draft?.date) setDate(draft.date);
    if (!initialQuoteContext?.guestCount && draft?.guestCount) {
      setGuestCount(draft.guestCount);
    }
    if (!initialQuoteContext?.startTime && draft?.startTime) {
      setStartTime(draft.startTime);
    }
    if (!initialQuoteContext?.endTime && draft?.endTime) {
      setEndTime(draft.endTime);
    }
    // Hydrate once per location mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount hydrate
  }, [location.id]);

  useEffect(() => {
    writeQuoteSessionDraft({
      date,
      startTime,
      endTime,
      guestCount,
      drinkMode: criteria.drinkMode,
      drinksPerInvitee: criteria.drinksPerInvitee,
      cakeKg: 3,
    });
  }, [
    criteria.drinkMode,
    criteria.drinksPerInvitee,
    date,
    endTime,
    guestCount,
    startTime,
  ]);

  const price = useMemo(() => {
    const quote = calculateBookingQuote({
      hourlyPrice: location.hourlyPrice,
      startTime,
      endTime,
      selectedExtras: [],
      guestCount,
      location,
      date: date || undefined,
    });
    const drinksCost = calculateDrinksCost({
      mode: criteria.drinkMode,
      drinksPerInvitee: criteria.drinksPerInvitee,
      guestCount,
      drinkUnitPrice: location.drinksPricing?.drinkUnitPrice,
      openBarPerInvitee: location.drinksPricing?.openBarPerInvitee,
      vatRate: location.drinksPricing?.vatRate,
    });
    return quote.locationCost + drinksCost;
  }, [
    criteria.drinkMode,
    criteria.drinksPerInvitee,
    date,
    endTime,
    guestCount,
    location,
    startTime,
  ]);

  const traits = locationSheetTraits(location);
  const isFavorite = favoriteLocationIds.includes(location.id);
  const isCompareSelected = compareLocationIds.includes(location.id);
  const wanted =
    criteria.partyServices.length > 0
      ? criteria.partyServices
      : partyServicesFromQuery(initialQuoteContext?.services);
  const included = new Set(includedPartyServices(location, wanted));
  const serviceLines = wanted.map((id) =>
    included.has(id)
      ? `${partyServiceLabel(id, "it")} incluso`
      : `${partyServiceLabel(id, "it")} a parte`,
  );
  const place = location.zoneLabel || location.city;
  const vibe = location.characteristics?.[0] ?? "";
  const capacity =
    (location.capacity || location.technicalDetails.maxGuests) > 0
      ? t("fino a {n} ospiti").replaceAll(
          "{n}",
          String(location.capacity || location.technicalDetails.maxGuests),
        )
      : "";
  const subtitle = [place, vibe, capacity].filter(Boolean).join(" · ");
  const returnPath = `${buildLocationHref(location.id, {
    guestCount,
    dates: date ? [date] : incomingDates,
    dateFrom: date || incomingDates[0] || null,
    dateTo: date || incomingDates[incomingDates.length - 1] || null,
  })}${wanted.length > 0 ? `&services=${wanted.join(",")}` : ""}&resume=1`;

  function persistDraft(autoSend: boolean) {
    if (autoSend) autoSendRef.current = true;
    writePendingAvailabilityDraft({
      locationId: location.id,
      date,
      startTime,
      endTime,
      guestCount,
      autoSend,
      contactShareConsent,
    });
  }

  function toggleCompare() {
    if (isCompareSelected) {
      toggleCompareLocation(location.id);
      return;
    }
    if (compareLocationIds.length >= MAX_COMPARE_LOCATIONS) {
      removeCompareLocation(compareLocationIds[0]);
    }
    toggleCompareLocation(location.id);
  }

  async function sendNow() {
    if (!date || sendingRef.current) return;
    if (!contactShareConsent) {
      setRequestError(
        "Per inviare la richiesta devi accettare la condivisione dei contatti se la festa viene confermata.",
      );
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setRequestError(null);

    const firstName = currentUser.name.trim().split(/\s+/)[0] || "ospite";
    const eventPayload: AvailabilityEventPayload = {
      title: `18 di ${firstName}`,
      description: "Richiesta di disponibilità dalla scheda location.",
      date,
      time: startTime,
      endTime,
      locationId: location.id,
      locationName: location.name,
      city: location.city,
      guestCount,
      services: [
        {
          id: "draft-location",
          category: "location",
          name: "Location · sala e drink",
          providerName: location.name,
          status: "confirmed",
          amountPaid: price,
        },
        ...wanted.map((id) => ({
          id: `want-${id}`,
          category:
            id === "photographer"
              ? ("photographer" as const)
              : id === "bakery"
                ? ("bakery" as const)
                : id === "security"
                  ? ("security" as const)
                  : id === "catering"
                    ? ("catering" as const)
                    : id === "decorations"
                      ? ("decorations" as const)
                      : ("dj" as const),
          name: included.has(id) ? "Incluso nella location" : "Da scegliere",
          providerName: included.has(id) ? location.name : "Da scegliere",
          status: included.has(id) ? ("confirmed" as const) : ("pending" as const),
          amountPaid: 0,
        })),
      ],
      totalCost: price,
      depositAmount: calculateLocationDeposit(price),
    };

    const result = await sendAvailabilityRequest({
      locationId: location.id,
      locationName: location.name,
      eventPayload,
      contactShareConsent,
    });
    sendingRef.current = false;
    setSending(false);
    if (!result.ok) {
      setRequestError(result.error);
      persistDraft(false);
      return;
    }
    clearPendingAvailabilityDraft();
    setRequestOpen(false);
    setSentLocationName(location.name);
    window.dispatchEvent(new Event("vibeup-chat-refresh"));
  }

  useEffect(() => {
    if (!isStorageHydrated || isGuest) return;
    if (!autoSendRef.current) return;
    if (!requestOpen) return;
    autoSendRef.current = false;
    persistDraft(false);
    void sendNow();
    // Auto-send once after the email link or password login.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send when auth becomes ready
  }, [isGuest, isStorageHydrated, requestOpen, currentUser.id]);

  return (
    <div className="relative min-h-dvh bg-platform-bg pb-[196px] text-platform-text">
      {preview ? (
        <p className="bg-platform-pink px-4 py-2.5 text-center text-[13px] font-extrabold tracking-[0.2px] text-platform-bg">
          Anteprima – visibile solo a te
        </p>
      ) : null}
      <div className="relative h-[330px] bg-platform-border lg:h-[420px]">
        {photos.length > 0 ? (
          <ImageCarousel
            images={photos}
            alt={location.name}
            className="h-full"
            frameClassName="h-full"
            sizes="(max-width: 1024px) 100vw, 72rem"
            priority
            showDots={false}
            showCounter={false}
            activeIndex={photoIndex}
            onIndexChange={setPhotoIndex}
          />
        ) : (
          <div className="h-full w-full bg-platform-border" aria-hidden />
        )}
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) router.back();
            else pushHomeHref(router, withAdminApp("/?tab=home"));
          }}
          className="absolute left-4 top-4 z-[2] inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0F1115]/75 text-platform-text"
          aria-label={t("Indietro")}
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden />
        </button>
        <div className="absolute right-4 top-4 z-[2] flex gap-2">
          <button
            type="button"
            onClick={toggleCompare}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${
              isCompareSelected
                ? "bg-platform-teal text-ink-inverse"
                : "bg-[#0F1115]/75 text-platform-text"
            }`}
            aria-label={
              isCompareSelected
                ? t("Rimuovi {name} dal confronto").replaceAll("{name}", location.name)
                : t("Aggiungi {name} al confronto").replaceAll("{name}", location.name)
            }
          >
            <GitCompareArrows className="h-[19px] w-[19px]" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => toggleFavoriteLocation(location.id)}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${
              isFavorite
                ? "bg-platform-pink text-ink-inverse"
                : "bg-[#0F1115]/75 text-platform-text"
            }`}
            aria-label={
              isFavorite
                ? t("Rimuovi {name} dai preferiti").replaceAll("{name}", location.name)
                : t("Aggiungi {name} ai preferiti").replaceAll("{name}", location.name)
            }
          >
            <Heart
              className="h-[19px] w-[19px]"
              fill={isFavorite ? "currentColor" : "none"}
              aria-hidden
            />
          </button>
        </div>
        {photos.length > 0 ? (
          <span className="absolute bottom-[34px] right-4 z-[2] rounded-full bg-[#0F1115]/75 px-2.5 py-1 text-[12px] font-semibold">
            {photoIndex + 1} / {photos.length}
          </span>
        ) : null}
      </div>

      <div className="relative -mt-6 rounded-t-[26px] bg-platform-bg px-5 pb-8 pt-[22px] lg:mx-auto lg:max-w-3xl">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
            {location.name}
          </h1>
          <p className="flex items-center gap-1.5 text-[14px] text-platform-text-secondary">
            <MapPin className="h-[15px] w-[15px]" aria-hidden />
            {subtitle}
          </p>
        </div>

        <div className="mt-[18px] grid grid-cols-3 gap-2">
          {traits.map((trait) => {
            const Icon = TRAIT_ICONS[trait.id as keyof typeof TRAIT_ICONS];
            return (
              <div
                key={trait.id}
                className="flex flex-col gap-1.5 rounded-2xl bg-platform-surface p-3"
              >
                <Icon className="h-[18px] w-[18px] text-platform-teal" aria-hidden />
                <span className="text-[12px] text-platform-text-secondary">
                  {t(trait.label)}
                </span>
                <span className="text-[14px] font-semibold">{t(trait.value)}</span>
              </div>
            );
          })}
        </div>

        {wanted.length > 0 ? (
          <div className="mt-[18px] flex flex-col gap-2">
            <span className="text-[11px] font-bold tracking-[1px] text-platform-text-tertiary">
              {t("PER LA TUA FESTA")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {wanted.map((id) => {
                const isIncluded = included.has(id);
                const label = partyServiceLabel(id, lang);
                return (
                  <span
                    key={id}
                    className={`rounded-full px-[11px] py-1.5 text-[13px] font-semibold ${
                      isIncluded
                        ? "bg-platform-teal-muted text-platform-teal"
                        : "bg-platform-pink-muted text-platform-pink"
                    }`}
                  >
                    {isIncluded ? `✓ ${label} ${t("incluso")}` : `+ ${label} ${t("a parte")}`}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}

        <p className="mt-[18px] text-[14.5px] leading-[1.5] text-[#C9CAD0]">
          {expanded || location.description.length < 140
            ? location.description
            : `${location.description.slice(0, 140).trim()}… `}
          {location.description.length >= 140 ? (
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              className="font-semibold text-platform-teal"
            >
              {expanded ? t("Mostra meno") : t("Leggi tutto")}
            </button>
          ) : null}
        </p>
      </div>

      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-platform-border bg-platform-surface-2 px-5 pt-3.5"
        style={{
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 0px))",
        }}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3.5">
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-brand)] text-[18px] font-extrabold sm:text-[20px]">
              {formatEuro(lang, price)}
            </p>
            <p className="text-[12px] leading-tight text-platform-text-secondary">
              {t("sala e drink · {n} ospiti").replaceAll("{n}", String(guestCount))}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              persistDraft(false);
              setRequestOpen(true);
            }}
            className="h-[52px] shrink-0 rounded-full bg-platform-pink px-4 font-[family-name:var(--font-brand)] text-[14px] font-extrabold text-ink-inverse sm:px-[22px] sm:text-[15px]"
          >
            {t("Richiedi disponibilità")}
          </button>
        </div>
      </div>

      {sentLocationName ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-4 pb-8 pt-16 sm:items-center">
          <div className="w-full max-w-md rounded-[24px] border border-platform-border bg-platform-surface p-5 text-platform-text">
            <p className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold">
              {t("Richiesta inviata")}
            </p>
            <p className="mt-3 text-[15px] leading-6 text-platform-text-secondary">
              {t("Richiesta inviata a {name}. Il locale ti risponde entro 24 ore. Ti avvisiamo appena risponde.").replaceAll(
                "{name}",
                sentLocationName,
              )}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => pushHomeHref(router, withAdminApp("/?tab=events"))}
                className="h-12 rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse"
              >
                {t("Vai alla mia festa")}
              </button>
              <button
                type="button"
                onClick={() => pushHomeHref(router, withAdminApp("/?tab=home"))}
                className="h-12 rounded-full border border-platform-border font-[family-name:var(--font-brand)] text-[15px] font-extrabold"
              >
                {t("Torna alla Home")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <PlatformRequestSheet
        open={requestOpen}
        locationId={location.id}
        locationName={location.name}
        locationCity={location.city}
        imageUrl={photos[0] ?? location.imageUrl}
        date={date}
        startTime={startTime}
        endTime={endTime}
        guestCount={guestCount}
        price={price}
        serviceLines={serviceLines}
        sending={sending}
        error={requestError}
        returnPath={returnPath}
        onClose={() => setRequestOpen(false)}
        onDateChange={setDate}
        onSend={() => void sendNow()}
        onPersistDraft={persistDraft}
        contactShareConsent={contactShareConsent}
        onContactShareConsentChange={setContactShareConsent}
      />
    </div>
  );
}
