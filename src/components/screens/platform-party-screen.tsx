"use client";

import { PartyContactsCard } from "@/components/party/party-contacts-card";
import { PartyVenueChat } from "@/components/party/party-venue-chat";
import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { parseIsoDate } from "@/lib/calendar-date";
import { formatEuro } from "@/lib/locale/format";
import {
  locationStatusLabel,
  nextPartyStep,
  PARTY_TIPS,
  partyFromEvent,
  partyFromRequest,
  partyReadyCount,
  partyTodos,
  type PartyView,
} from "@/lib/party-festa";
import type { Location } from "@/types/location";
import {
  PARTY_SERVICE_OPTIONS,
  type PartyServicePick,
} from "@/types/party-criteria";
import {
  readPartyFestaExtra,
  togglePartyChecklist,
} from "@/lib/party-festa-store";
import {
  Cake,
  Camera,
  Check,
  ChevronDown,
  Lightbulb,
  Music,
  Pencil,
  Shield,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

const SERVICE_ICONS = {
  dj: Music,
  photographer: Camera,
  bakery: Cake,
  security: Shield,
  catering: UtensilsCrossed,
  decorations: Sparkles,
} as const;

function shortPartyDate(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function monthShort(date: string) {
  const parsed = parseIsoDate(date);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("it-IT", { month: "short" })
    .format(new Date(parsed.year, parsed.month - 1, parsed.day))
    .replace(".", "")
    .toUpperCase();
}

function dayNumber(date: string) {
  return parseIsoDate(date)?.day ?? "";
}

function weekdayLong(date: string) {
  const parsed = parseIsoDate(date);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(
    new Date(parsed.year, parsed.month - 1, parsed.day),
  );
}

function countdownAt(target: Date, nowMs: number) {
  const targetTime = target.getTime();
  if (Number.isNaN(targetTime) || targetTime <= nowMs) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const diff = targetTime - nowMs;
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor((diff % 86_400_000) / 3_600_000),
    minutes: Math.floor((diff % 3_600_000) / 60_000),
    seconds: Math.floor((diff % 60_000) / 1000),
  };
}

function partyStart(party: PartyView) {
  const parsed = parseIsoDate(party.date);
  if (!parsed) return new Date(Number.NaN);
  const [hours, minutes] = (party.time || "21:00").split(":").map(Number);
  return new Date(parsed.year, parsed.month - 1, parsed.day, hours || 21, minutes || 0);
}

export function PlatformPartyScreen({
  isActive = true,
  focusId,
  onCreateEvent,
}: {
  isActive?: boolean;
  focusId?: string;
  onCreateEvent?: () => void;
}) {
  const router = useRouter();
  const { lang, t } = useDemoLanguage();
  const { currentUser, events, toggleEventChecklistItem, updateEventTitle } =
    useAppState();
  const { organizerOpenRequests, requests, resumeAvailabilityConfirm } =
    useAvailabilityRequests();
  const userId = currentUser.id;
  const [selectedId, setSelectedId] = useState(focusId ?? "");
  const chatAnchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<"todo" | "tips">("todo");
  const [now, setNow] = useState(() => Date.now());
  const [reduceMotion, setReduceMotion] = useState(false);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [catalogLocations, setCatalogLocations] = useState<Location[]>([]);
  const [serviceSheetOpen, setServiceSheetOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/catalog/listings")
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { locations?: Location[] };
        if (!cancelled && Array.isArray(payload.locations)) {
          setCatalogLocations(payload.locations);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const catalogById = useMemo(() => {
    return new Map(catalogLocations.map((location) => [location.id, location]));
  }, [catalogLocations]);

  const parties = useMemo(() => {
    const requestParties = organizerOpenRequests
      .filter((request) => request.eventPayload.requestKind !== "service")
      .map((request) => {
        const extra = readPartyFestaExtra(userId, request.id);
        return partyFromRequest(
          request,
          extra,
          catalogById.get(request.eventPayload.locationId),
        );
      });
    const eventParties = events
      .filter((event) => !event.id.startsWith("demo-"))
      .map((event) =>
        partyFromEvent(
          event,
          readPartyFestaExtra(userId, event.id),
          event.locationId ? catalogById.get(event.locationId) : undefined,
        ),
      );
    const seen = new Set(eventParties.map((party) => `${party.locationId}:${party.date}`));
    const pending = requestParties.filter(
      (party) => !seen.has(`${party.locationId}:${party.date}`),
    );
    return [...pending, ...eventParties];
    // tick refreshes local festa extras after checklist toggles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogById, events, organizerOpenRequests, tick, userId]);

  const party = focusId
    ? (parties.find((item) => item.id === focusId) ?? null)
    : (parties.find((item) => item.id === selectedId) ?? parties[0] ?? null);

  useEffect(() => {
    if (party && !selectedId) setSelectedId(party.id);
  }, [party, selectedId]);

  useEffect(() => {
    function resolveStoredPartyId(stored: string) {
      const request = requests.find((item) => item.id === stored);
      const partyDate =
        request?.userSelectedDate || request?.eventPayload.date || "";
      const matchingEvent = request
        ? events.find(
            (event) =>
              event.locationId ===
                (request.locationId || request.eventPayload.locationId) &&
              event.date === partyDate,
          )
        : undefined;
      if (request?.status === "confirmed") {
        return matchingEvent?.id ?? null;
      }
      return matchingEvent?.id ?? stored;
    }

    function openStoredParty() {
      const stored = sessionStorage.getItem("vibeup-open-party");
      if (stored) {
        const targetId = resolveStoredPartyId(stored);
        const ready = Boolean(
          targetId && parties.some((item) => item.id === targetId),
        );
        if (ready && targetId) {
          setSelectedId(targetId);
          sessionStorage.removeItem("vibeup-open-party");
          if (sessionStorage.getItem("vibeup-open-party-chat") === "1") {
            sessionStorage.removeItem("vibeup-open-party-chat");
            window.setTimeout(() => {
              chatAnchorRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }, 250);
          }
        }
      } else if (sessionStorage.getItem("vibeup-open-party-chat") === "1") {
        sessionStorage.removeItem("vibeup-open-party-chat");
        window.setTimeout(() => {
          chatAnchorRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 250);
      }
    }
    openStoredParty();
    window.addEventListener("vibeup-open-party", openStoredParty);
    return () => window.removeEventListener("vibeup-open-party", openStoredParty);
  }, [events, parties.length, requests]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!isActive || reduceMotion) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isActive, reduceMotion]);

  if (!party) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center text-platform-text">
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold">
          {t("La mia festa")}
        </h1>
        <p className="mt-3 text-[15px] text-platform-text-secondary">
          {t("Non hai ancora una festa in programma.")}
        </p>
        <button
          type="button"
          onClick={onCreateEvent}
          className="mt-6 h-[52px] rounded-full bg-platform-pink px-6 font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse"
        >
          {t("Crea la tua festa")}
        </button>
      </div>
    );
  }

  const countdown = countdownAt(partyStart(party), now);
  const todos = partyTodos(party.date, party.services);
  const checked = new Set(party.checklistCheckedIds);
  checked.add("location");
  const todoLeft = todos.filter((item) => !checked.has(item.id)).length;
  const progress = partyReadyCount(party);
  const next = nextPartyStep(party);
  const nextService = party.services.find(
    (service) => !service.included && !service.chosenName && !service.skipped,
  );

  function toggleTodo(itemId: string) {
    if (!party) return;
    if (party.kind === "event") toggleEventChecklistItem(party.id, itemId);
    else togglePartyChecklist(userId, party.id, itemId);
    setTick((value) => value + 1);
  }

  return (
    <div className="flex flex-col gap-4 px-5 pb-8 pt-5 text-platform-text lg:mx-auto lg:max-w-3xl">
      <div className="flex items-center justify-between pr-12">
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
          {t("La mia festa")}
        </h1>
        <button
          type="button"
          onClick={() => {
            setTitleDraft(party.title);
            setEditing((value) => !value);
          }}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-platform-border bg-platform-surface-2"
          aria-label={t("Modifica la festa")}
        >
          <Pencil className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </div>

      {parties.length > 1 ? (
        <label className="flex flex-col gap-1 text-[13px] text-platform-text-secondary">
          {t("Le tue feste")}
          <select
            value={party.id}
            onChange={(event) => setSelectedId(event.target.value)}
            className="h-11 rounded-[14px] border border-platform-border bg-platform-surface px-3 text-[15px] text-platform-text"
          >
            {parties.map((item) => (
              <option key={item.id} value={item.id}>
                {item.locationName} · {shortPartyDate(item.date)}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {editing ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (party.kind === "event") updateEventTitle(party.id, titleDraft.trim() || party.title);
            setEditing(false);
          }}
        >
          <input
            value={titleDraft}
            onChange={(event) => setTitleDraft(event.target.value)}
            className="h-11 flex-1 rounded-[14px] border border-platform-border bg-platform-surface px-3"
          />
          <button type="submit" className="h-11 rounded-full bg-platform-teal px-4 font-semibold text-ink-inverse">
            {t("Salva")}
          </button>
        </form>
      ) : null}

      <section className="overflow-hidden rounded-[22px] border border-platform-border bg-platform-surface">
        <div className="flex items-center gap-3.5 p-4">
          <div className="flex h-[70px] w-16 flex-none flex-col items-center justify-center rounded-2xl bg-platform-pink text-ink-inverse">
            <span className="text-[12px] font-bold tracking-[1px]">{monthShort(party.date)}</span>
            <span className="font-[family-name:var(--font-brand)] text-[28px] font-black leading-none">
              {dayNumber(party.date)}
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-brand)] text-[17px] font-extrabold">
              {party.title}
              {organizerOpenRequests.find((item) => item.id === party.id)
                ?.eventPayload.trial
                ? " · Prova"
                : ""}
            </p>
            <p className="text-[13.5px] text-platform-text-secondary">
              {weekdayLong(party.date)} · {party.time}
              {party.endTime ? ` – ${party.endTime}` : ""} · {party.guestCount} {t("ospiti")}
            </p>
          </div>
        </div>

        {party.locationStatus === "proposal" ? (
          <p className="px-4 pb-4 text-[14px] font-semibold text-platform-pink">
            {t("In attesa della tua risposta")}
          </p>
        ) : (
          <div
            className="grid grid-cols-4 gap-1.5 px-4 pb-4"
            role="timer"
            aria-label={t("Tempo che manca alla festa")}
          >
            {(
              [
                [countdown.days, "GIORNI", false],
                [countdown.hours, "ORE", false],
                [countdown.minutes, "MIN", false],
                [countdown.seconds, "SEC", true],
              ] as const
            ).map(([value, label, pink]) => (
              <div
                key={label}
                className="flex flex-col items-center rounded-xl border border-platform-border bg-platform-bg py-1.5"
              >
                <span
                  className={`font-[family-name:var(--font-brand)] text-[19px] font-black leading-tight ${
                    pink ? "text-platform-pink" : ""
                  }`}
                >
                  {pad(value)}
                </span>
                <span className="text-[9.5px] font-semibold tracking-[1px] text-platform-text-secondary">
                  {label}
                </span>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="flex h-12 w-full items-center justify-between border-t border-platform-border bg-platform-surface-2 px-4 text-[14px] font-semibold"
          aria-expanded={open}
        >
          <span>
            {t("Da fare e consigli")}
            <span className="ml-1.5 rounded-full bg-platform-pink-muted px-2 py-0.5 text-[12px] text-platform-pink">
              {todoLeft}
            </span>
          </span>
          <ChevronDown
            className={`h-[18px] w-[18px] text-platform-text-secondary ${open ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>

        {open ? (
          <div className="flex flex-col gap-3 bg-platform-surface-2 px-4 pb-4 pt-1">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-platform-bg p-1">
              <button
                type="button"
                onClick={() => setTab("todo")}
                className={`h-9 rounded-[9px] text-[13.5px] font-semibold ${
                  tab === "todo" ? "bg-platform-text text-ink-inverse" : "text-platform-text-secondary"
                }`}
              >
                {t("Da fare")}
              </button>
              <button
                type="button"
                onClick={() => setTab("tips")}
                className={`h-9 rounded-[9px] text-[13.5px] font-semibold ${
                  tab === "tips" ? "bg-platform-text text-ink-inverse" : "text-platform-text-secondary"
                }`}
              >
                {t("Consigli")}
              </button>
            </div>
            {tab === "todo" ? (
              <div>
                {todos.map((item) => {
                  const done = checked.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleTodo(item.id)}
                      className="flex min-h-11 w-full items-center gap-3 py-1.5 text-left"
                    >
                      <span
                        className={`flex h-[22px] w-[22px] items-center justify-center rounded-[7px] ${
                          done
                            ? "bg-platform-teal"
                            : "border-2 border-[#5A5C64]"
                        }`}
                      >
                        {done ? <Check className="h-3 w-3 text-ink-inverse" strokeWidth={3.5} /> : null}
                      </span>
                      <span className="flex flex-col">
                        <span className={done ? "text-platform-text-tertiary line-through" : "font-medium"}>
                          {t(item.label)}
                        </span>
                        <span className="text-[12px] text-platform-text-tertiary">{item.when}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {PARTY_TIPS.map((tip) => (
                  <p key={tip} className="flex gap-2.5 text-[14px] leading-[1.45] text-[#C9CAD0]">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-platform-teal" aria-hidden />
                    {t(tip)}
                  </p>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-[13.5px]">
          <span className="font-semibold">
            {t("{ready} di {total} pronti")
              .replace("{ready}", String(progress.ready))
              .replace("{total}", String(progress.total))}
          </span>
          {next ? (
            <span className="text-platform-text-secondary">
              {t("Prossimo: {step}").replace("{step}", t(next))}
            </span>
          ) : null}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-platform-divider">
          <div
            className="h-full rounded-full bg-platform-teal"
            style={{ width: `${progress.total ? (progress.ready / progress.total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {party.locationStatus === "proposal" ? (
        <section className="rounded-[22px] border border-platform-pink bg-platform-surface p-4">
          <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
            {t("Il locale ti ha proposto una modifica")}
          </p>
          <p className="mt-1 text-[13.5px] text-platform-text-secondary">
            {weekdayLong(party.date)} · {party.time}
            {party.endTime ? ` – ${party.endTime}` : ""}
          </p>
          <button
            type="button"
            onClick={() => resumeAvailabilityConfirm(party.id)}
            className="mt-3 h-11 w-full whitespace-nowrap rounded-full bg-platform-pink px-5 font-[family-name:var(--font-brand)] text-[14px] font-extrabold text-ink-inverse"
          >
            {t("Vedi proposta")}
          </button>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-[22px] border border-platform-border bg-platform-surface">
        <div className="flex items-center gap-3 p-3.5">
          <div className="relative h-[46px] w-[46px] overflow-hidden rounded-[13px] bg-platform-bg">
            {party.imageUrl ? (
              <SafeImage src={party.imageUrl} alt="" fill className="object-cover" sizes="46px" />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-platform-text-tertiary">{t("Location")}</p>
            <p className="text-[15px] font-semibold leading-snug">{party.locationName}</p>
          </div>
          <span className="rounded-full border border-platform-teal px-2.5 py-1 text-[12px] font-semibold text-platform-teal">
            {t(locationStatusLabel(party.locationStatus))}
          </span>
        </div>

        {party.services.map((service) => {
          const Icon = SERVICE_ICONS[service.id];
          const ready = service.included || Boolean(service.chosenName) || service.skipped;
          const isNext = nextService?.id === service.id;
          return (
            <div
              key={service.id}
              className="flex items-center gap-3 border-t border-platform-divider p-3.5"
            >
              <span
                className={`flex h-[46px] w-[46px] items-center justify-center rounded-[13px] ${
                  ready ? "bg-platform-teal-muted" : "bg-platform-pink-muted"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${ready ? "text-platform-teal" : "text-platform-pink"}`}
                  aria-hidden
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-platform-text-tertiary">
                  {t(service.label)}
                </p>
                <p className="text-[15px] font-semibold">
                  {service.included
                    ? t("Incluso nella location")
                    : service.chosenName
                      ? service.chosenName
                      : service.skipped
                        ? t("Già organizzato")
                        : t("Da scegliere")}
                </p>
              </div>
              {ready ? (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-platform-teal">
                  <Check className="h-3.5 w-3.5 text-ink-inverse" strokeWidth={3.5} />
                </span>
              ) : (
                <Link
                  href={`/scegli-servizio?party=${encodeURIComponent(party.id)}&kind=${party.kind}&service=${service.id}&date=${encodeURIComponent(party.date)}`}
                  className={`flex h-9 items-center rounded-full px-4 text-[13px] font-extrabold ${
                    isNext
                      ? "bg-platform-pink font-[family-name:var(--font-brand)] text-ink-inverse"
                      : "border border-platform-border font-semibold text-platform-text"
                  }`}
                >
                  {t("Scegli")}
                </Link>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setServiceSheetOpen(true)}
          className="flex h-12 w-full items-center justify-center border-t border-platform-divider text-[14px] font-semibold text-platform-teal"
        >
          + {t("Aggiungi un servizio")}
        </button>
      </section>

      {party.locationStatus === "confirmed" ? (
        <PartyContactsCard
          requestId={
            party.kind === "request"
              ? party.id
              : requests.find(
                  (item) =>
                    item.requesterUserId === userId &&
                    item.status === "confirmed" &&
                    item.locationId === party.locationId &&
                    (item.userSelectedDate || item.eventPayload.date) ===
                      party.date,
                )?.id
          }
          eventId={party.kind === "event" ? party.id : undefined}
          locationId={party.locationId}
          role="guest"
        />
      ) : null}

      {party.locationId ? (
        <div ref={chatAnchorRef}>
          <PartyVenueChat
            requestId={
              party.kind === "request"
                ? party.id
                : requests.find(
                    (item) =>
                      item.requesterUserId === userId &&
                      item.locationId === party.locationId &&
                      item.status !== "cancelled",
                  )?.id
            }
            locationId={party.locationId}
            locationName={party.locationName}
          />
        </div>
      ) : null}

      <div className="flex items-baseline justify-between px-1">
        <span className="text-[14px] text-platform-text-secondary">{t("Totale stimato")}</span>
        <span className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold">
          {formatEuro(lang, party.total)}
        </span>
      </div>

      {serviceSheetOpen ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-service-title"
            className="w-full max-w-md rounded-[24px] bg-platform-surface p-5"
          >
            <h2
              id="add-service-title"
              className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold"
            >
              Aggiungi un servizio
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {PARTY_SERVICE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    const service = option.id as PartyServicePick;
                    setServiceSheetOpen(false);
                    router.push(
                      `/scegli-servizio?party=${encodeURIComponent(party.id)}&kind=${party.kind}&service=${service}&date=${encodeURIComponent(party.date)}`,
                    );
                  }}
                  className="flex h-12 items-center justify-center rounded-[16px] border border-platform-border text-[14px] font-semibold"
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setServiceSheetOpen(false)}
              className="mt-4 h-11 w-full rounded-full border border-platform-border text-[14px] font-semibold text-platform-text-secondary"
            >
              Chiudi
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
