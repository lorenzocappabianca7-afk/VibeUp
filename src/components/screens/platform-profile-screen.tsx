"use client";

import { PlatformCard } from "@/components/platform/card";
import { PlatformPageHeader } from "@/components/platform/page-header";
import { AvatarCropModal } from "@/components/profile/avatar-crop-modal";
import { ProfileSettingsView } from "@/components/profile/settings/profile-settings-view";
import { HardNavLink } from "@/components/navigation/hard-nav-link";
import { useAccountGate } from "@/context/account-gate-context";
import { GUEST_USER, useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import {
  readSelectedVenueId,
  writePreferredAppView,
  writeSelectedVenueId,
} from "@/lib/admin-access";
import { listingsForBusiness } from "@/lib/manager-listings";
import { parseIsoDate } from "@/lib/calendar-date";
import {
  partyFromEvent,
  partyFromRequest,
  partyReadyCount,
  type PartyView,
} from "@/lib/party-festa";
import { readPartyFestaExtra } from "@/lib/party-festa-store";
import type { Location } from "@/types/location";
import type { SettingsPanelId } from "@/types/user-settings";
import {
  Bell,
  ChevronRight,
  CircleHelp,
  Heart,
  Shield,
  Store,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

function initialsFromName(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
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

export function PlatformProfileScreen({
  isActive = true,
}: {
  isActive?: boolean;
}) {
  const {
    currentUser,
    events,
    favoriteLocationIds,
    favoriteServiceIds,
    isGuest,
    managedListings,
    switchAccount,
    signOutEverywhere,
    deleteAccount,
    updateCurrentUser,
  } = useAppState();
  const { organizerOpenRequests } = useAvailabilityRequests();
  const { openAuth } = useAccountGate();
  const { setTab } = useTabNavigation();
  const [settingsPanel, setSettingsPanel] = useState<SettingsPanelId | null>(
    null,
  );
  const [venuePending, setVenuePending] = useState(false);
  const [deleteCode, setDeleteCode] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [avatarCropFile, setAvatarCropFile] = useState<File | null>(null);
  const [catalogLocations, setCatalogLocations] = useState<Location[]>([]);

  if (!isActive) {
    if (settingsPanel) setSettingsPanel(null);
    if (avatarCropFile) setAvatarCropFile(null);
  }

  useEffect(() => {
    if (isGuest) {
      setVenuePending(false);
      return;
    }
    let cancelled = false;
    void fetch("/api/auth/onboarding", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { venuePending?: boolean };
        if (!cancelled) setVenuePending(Boolean(payload.venuePending));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isGuest, currentUser.id]);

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

  const nextParty = useMemo(() => {
    const userId = currentUser.id;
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
    const seen = new Set(
      eventParties.map((party) => `${party.locationId}:${party.date}`),
    );
    const pending = requestParties.filter(
      (party) => !seen.has(`${party.locationId}:${party.date}`),
    );
    const parties: PartyView[] = [...pending, ...eventParties].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    return parties[0] ?? null;
  }, [catalogById, currentUser.id, events, organizerOpenRequests]);

  const favoriteCount = favoriteLocationIds.length + favoriteServiceIds.length;
  const progress = nextParty ? partyReadyCount(nextParty) : null;
  const ownedVenues = listingsForBusiness(managedListings, {
    email: currentUser.email,
    userId: currentUser.id,
  }).sort((a, b) => a.location.name.localeCompare(b.location.name, "it"));
  const [selectedVenueId, setSelectedVenueId] = useState("");
  useEffect(() => {
    const sync = () => setSelectedVenueId(readSelectedVenueId());
    sync();
    window.addEventListener("vibeup-selected-venue", sync);
    return () => window.removeEventListener("vibeup-selected-venue", sync);
  }, []);
  const ownedVenue =
    ownedVenues.find((item) => item.id === selectedVenueId) ?? ownedVenues[0];

  function openVenueApp() {
    if (ownedVenue) writeSelectedVenueId(ownedVenue.id);
    writePreferredAppView("manager");
    updateCurrentUser({ accountType: "business" });
    setTab("notifications");
  }

  if (settingsPanel) {
    return (
      <>
        <ProfileSettingsView
          panel={settingsPanel}
          onClose={() => setSettingsPanel(null)}
        />
        {avatarCropFile ? (
          <AvatarCropModal
            file={avatarCropFile}
            onCancel={() => setAvatarCropFile(null)}
            onConfirm={(dataUrl) => {
              updateCurrentUser({ avatarUrl: dataUrl });
              setAvatarCropFile(null);
            }}
          />
        ) : null}
      </>
    );
  }

  const menu = [
    {
      id: "favorites" as const,
      icon: Heart,
      label: "Preferiti",
      value: favoriteCount > 0 ? String(favoriteCount) : undefined,
    },
    {
      id: "notifications" as const,
      icon: Bell,
      label: "Notifiche",
      value: "Email e WhatsApp",
    },
    {
      id: "settings" as const,
      icon: UserRound,
      label: "Dati personali",
    },
    {
      id: "privacySecurity" as const,
      icon: Shield,
      label: "Privacy e sicurezza",
    },
    {
      id: "help" as const,
      icon: CircleHelp,
      label: "Aiuto",
    },
  ];

  return (
    <div className="min-w-0 space-y-[18px] pb-4">
      <PlatformPageHeader title="Profilo" className="pr-12" />

      {ownedVenue ? (
        <div className="flex flex-col gap-2 rounded-[20px] border border-platform-teal-border bg-platform-teal-muted p-3.5 text-platform-text">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-platform-bg">
              <Store className="h-5 w-5 text-platform-teal" strokeWidth={2} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">
                Il tuo locale: {ownedVenue.location.name}
              </span>
            </span>
            <button
              type="button"
              onClick={openVenueApp}
              className="shrink-0 text-[13.5px] font-bold text-platform-teal"
            >
              Apri app locale
            </button>
          </div>
          {ownedVenues.length > 1 ? (
            <label className="text-[13px] text-platform-text-secondary">
              Scegli il locale
              <select
                value={ownedVenue.id}
                onChange={(event) => writeSelectedVenueId(event.target.value)}
                className="mt-1 h-11 w-full rounded-[14px] border border-platform-border bg-platform-bg px-3 text-[14px] text-platform-text"
              >
                {ownedVenues.map((venue) => (
                  <option key={venue.id} value={venue.id}>
                    {venue.location.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center gap-3.5">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[24px] font-black text-platform-bg">
          {currentUser.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUser.avatarUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            initialsFromName(currentUser.name) || "VU"
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-[family-name:var(--font-brand)] text-[18px] font-extrabold text-platform-text">
            {isGuest ? "Ospite" : currentUser.name}
          </p>
          <p className="truncate text-[13.5px] text-platform-text-secondary">
            {isGuest ? "Accedi per salvare la tua festa" : currentUser.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              openAuth({
                mode: "login",
                reason: "Accedi per modificare il profilo.",
              });
              return;
            }
            setSettingsPanel("settings");
          }}
          className="flex h-[38px] shrink-0 items-center rounded-full border border-platform-border px-3.5 text-[13.5px] font-semibold text-platform-text"
        >
          {isGuest ? "Accedi" : "Modifica"}
        </button>
      </div>

      {nextParty ? (
        <button
          type="button"
          onClick={() => setTab("events")}
          className="w-full text-left"
        >
          <PlatformCard className="flex items-center gap-3 p-3.5">
            <span className="flex h-[50px] w-[46px] shrink-0 flex-col items-center justify-center rounded-[13px] bg-platform-pink text-platform-bg">
              <span className="text-[10px] font-bold tracking-[1px]">
                {monthShort(nextParty.date)}
              </span>
              <span className="font-[family-name:var(--font-brand)] text-[20px] font-black leading-none">
                {dayNumber(nextParty.date)}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-platform-text-tertiary">
                La tua prossima festa
              </span>
              <span className="block truncate text-[15px] font-semibold text-platform-text">
                {nextParty.title}
                {progress
                  ? ` · ${progress.ready} di ${progress.total} pronti`
                  : ""}
              </span>
            </span>
            <ChevronRight
              className="h-[18px] w-[18px] shrink-0 text-platform-text-secondary"
              aria-hidden
            />
          </PlatformCard>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setTab("home")}
          className="w-full text-left"
        >
          <PlatformCard className="flex items-center gap-3 p-3.5">
            <span className="flex h-[50px] w-[46px] shrink-0 items-center justify-center rounded-[13px] bg-platform-pink text-platform-bg">
              <span className="font-[family-name:var(--font-brand)] text-[20px] font-black">
                +
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] text-platform-text-tertiary">
                La tua prossima festa
              </span>
              <span className="block text-[15px] font-semibold text-platform-text">
                Crea la tua festa
              </span>
            </span>
            <ChevronRight
              className="h-[18px] w-[18px] shrink-0 text-platform-text-secondary"
              aria-hidden
            />
          </PlatformCard>
        </button>
      )}

      <nav className="overflow-hidden rounded-[20px] border border-platform-border bg-platform-surface">
        {menu.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSettingsPanel(item.id)}
            className={`flex h-[54px] w-full items-center gap-3 px-3.5 text-left text-[15px] text-platform-text ${
              index > 0 ? "border-t border-platform-divider" : ""
            }`}
          >
            <item.icon
              className="h-5 w-5 shrink-0 text-platform-text-secondary"
              strokeWidth={2}
              aria-hidden
            />
            <span className="min-w-0 flex-1">{item.label}</span>
            {item.value ? (
              <span className="text-[13px] text-platform-text-tertiary">
                {item.value}
              </span>
            ) : null}
          </button>
        ))}
      </nav>

      {venuePending ? (
        <p className="rounded-[20px] border border-platform-border bg-platform-surface px-3.5 py-3 text-[13.5px] text-platform-text-secondary">
          Richiesta in attesa. Finché un admin non assegna il locale resti un utente normale.
        </p>
      ) : null}

      {ownedVenue ? null : (
        <HardNavLink
          href="/business/onboarding"
          className="flex items-center gap-3 rounded-[20px] border border-platform-teal-border bg-platform-teal-muted p-3.5 text-platform-text"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-platform-bg">
            <Store className="h-5 w-5 text-platform-teal" strokeWidth={2} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">
              Hai un locale o sei un DJ?
            </span>
            <span className="block text-[13px] text-platform-text-secondary">
              Ricevi richieste da VibeUp
            </span>
          </span>
          <span className="text-[13.5px] font-bold text-platform-teal">Inizia</span>
        </HardNavLink>
      )}

      {isGuest ? (
        <button
          type="button"
          onClick={() => {
            openAuth({
              mode: "login",
              reason: "Accedi al tuo account VibeUp.",
            });
          }}
          className="mx-auto block text-[14px] font-semibold text-platform-text-secondary"
        >
          Accedi
        </button>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => switchAccount(GUEST_USER.id)}
            className="text-[14px] font-semibold text-platform-text-secondary"
          >
            Esci
          </button>
          <button
            type="button"
            onClick={() => signOutEverywhere()}
            className="text-[14px] font-semibold text-platform-text-secondary"
          >
            Esci da tutti i dispositivi
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteOpen(true);
              setDeleteError("");
              setDeleteCode("");
              void fetch("/api/auth/send-activation", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                  email: currentUser.email,
                  purpose: "delete_account",
                }),
              });
            }}
            className="text-[14px] font-semibold text-platform-pink"
          >
            Elimina account
          </button>
          {deleteOpen ? (
            <div className="w-full rounded-[20px] border border-platform-border bg-platform-surface p-3.5">
              <p className="text-[13px] text-platform-text-secondary">
                Ti abbiamo inviato un codice. Inseriscilo per eliminare l’account.
              </p>
              <input
                inputMode="numeric"
                value={deleteCode}
                onChange={(event) =>
                  setDeleteCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Codice a 6 cifre"
                className="mt-2 h-11 w-full rounded-[14px] border border-platform-border bg-platform-bg px-3 text-center tracking-[0.3em]"
              />
              {deleteError ? (
                <p className="mt-2 text-[13px] text-platform-pink">{deleteError}</p>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  void deleteAccount(currentUser.id, deleteCode).then((result) => {
                    if (!result.ok) {
                      setDeleteError(result.error);
                      return;
                    }
                    setDeleteOpen(false);
                  });
                }}
                className="mt-3 h-11 w-full rounded-full bg-platform-pink text-[14px] font-semibold text-platform-bg"
              >
                Conferma eliminazione
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
