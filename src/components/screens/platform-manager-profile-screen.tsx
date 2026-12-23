"use client";

import { SafeImage } from "@/components/ui/safe-image";
import { ProfileSettingsView } from "@/components/profile/settings/profile-settings-view";
import { useAppState } from "@/context/app-state-context";
import { getLocationById } from "@/lib/location";
import { locationSheetTraits } from "@/lib/location-sheet-traits";
import { listingsForBusiness } from "@/lib/manager-listings";
import type { ManagedLocationListing, ManagedServiceListing } from "@/types/admin";
import type { Location } from "@/types/location";
import type { SettingsPanelId } from "@/types/user-settings";
import { useEffect, useMemo, useState } from "react";

function emptyLocation(name: string): Location {
  return {
    id: `listing-${Date.now()}`,
    name,
    city: "",
    comune: "",
    regione: "Piemonte",
    address: "",
    geoArea: "torino_citta",
    zoneLabel: "",
    latitude: 0,
    longitude: 0,
    imageUrl: "",
    gallery: [],
    description: "",
    technicalDetails: {
      surfaceSqm: 0,
      parkingSpots: 0,
      minHours: 0,
      maxGuests: 0,
    },
    hourlyPrice: 0,
    capacity: 0,
    partyTypes: ["festa"],
    deposit: 0,
    includedServices: [],
    contactsBeenHere: { count: 0, contacts: [] },
  };
}

function applyVenueTraits(
  location: Location,
  traits: Record<string, string>,
): Location {
  const included = location.includedServices.filter(
    (item) =>
      !/chiusura alle|fino alle|audio|luci|parcheggio|aperitivo|cena|buffet|catering|cucina|menu/i.test(
        item,
      ),
  );
  if (traits.hours && traits.hours !== "Da chiedere") {
    included.push(`Chiusura alle ${traits.hours}`);
  }
  if (traits.audio && traits.audio !== "Da chiedere") {
    included.push(traits.audio === "A parte" ? "Audio e luci a parte" : "Audio e luci");
  }
  if (traits.food && traits.food !== "Da chiedere") {
    included.push(traits.food);
  }
  if (traits.parking && traits.parking !== "Da chiedere") {
    included.push(
      traits.parking === "Privato" ? "Parcheggio privato" : `Parcheggio ${traits.parking}`,
    );
  }

  const characteristics = (location.characteristics ?? []).filter(
    (item) =>
      !/giardino|parco|esterno|terrazza|corte|veranda|esclusiva|condivis/i.test(item),
  );
  if (traits.outdoor && traits.outdoor !== "Da chiedere") {
    characteristics.push(traits.outdoor);
  }
  if (traits.exclusive === "Sì") characteristics.push("In esclusiva");
  if (traits.exclusive === "No") characteristics.push("Non in esclusiva");

  return {
    ...location,
    includedServices: included,
    characteristics,
    technicalDetails: {
      ...location.technicalDetails,
      outdoorArea:
        Boolean(traits.outdoor) &&
        traits.outdoor !== "Da chiedere" &&
        traits.outdoor !== "No",
    },
  };
}

export function PlatformManagerProfileScreen() {
  const {
    businessProfile,
    currentUser,
    managedListings,
    upsertManagedListing,
    saveBusinessProfile,
    switchAccount,
  } = useAppState();
  const isVenue = !businessProfile || businessProfile.category === "locale";
  const listing = listingsForBusiness(managedListings, {
    email: currentUser.email,
    businessName: businessProfile?.businessName,
  })[0];
  const catalog =
    listing?.location ??
    getLocationById(
      businessProfile?.businessName?.toLowerCase().includes("vittorina")
        ? "loc-vittorina"
        : "",
    );
  const initial =
    listing?.location ??
    catalog ??
    emptyLocation(businessProfile?.businessName ?? currentUser.name);
  const [location, setLocation] = useState<Location>(initial);
  const initialTraits = useMemo(() => {
    const next: Record<string, string> = {};
    for (const trait of locationSheetTraits(initial)) next[trait.id] = trait.value;
    return next;
  }, [initial]);
  const [traits, setTraits] = useState<Record<string, string>>(initialTraits);
  const [servicePrice, setServicePrice] = useState(
    businessProfile && "rateAmount" in businessProfile
      ? String(businessProfile.rateAmount)
      : "",
  );
  const [settingsPanel, setSettingsPanel] = useState<SettingsPanelId | null>(null);
  const traitFields = locationSheetTraits(location);

  useEffect(() => {
    if (!listing?.location) return;
    setLocation(listing.location);
    const next: Record<string, string> = {};
    for (const trait of locationSheetTraits(listing.location)) {
      next[trait.id] = trait.value;
    }
    setTraits(next);
  }, [listing?.id, listing?.updatedAt]);

  function saveVenue() {
    const nextLocation = applyVenueTraits(location, traits);
    const next: ManagedLocationListing = {
      id: listing?.id ?? nextLocation.id,
      category: "locali",
      location: nextLocation,
      menu: listing?.menu ?? "",
      published: listing?.published ?? false,
      status: listing?.status ?? "draft",
      source: "business",
      submitterEmail: currentUser.email,
      updatedAt: new Date().toISOString(),
    };
    upsertManagedListing(next);
    setLocation(nextLocation);
    if (businessProfile?.category === "locale") {
      saveBusinessProfile({
        ...businessProfile,
        businessName: nextLocation.name,
        address: nextLocation.address,
        maxCapacity: nextLocation.capacity,
        hourlyPrice: nextLocation.eventPrice ?? nextLocation.hourlyPrice,
      });
    }
  }

  function saveService() {
    const amount = Number(servicePrice);
    const next: ManagedServiceListing = {
      id: `service-${currentUser.id}`,
      category:
        businessProfile?.category === "fotografo"
          ? "fotografo"
          : businessProfile?.category === "decorazioni"
            ? "decorazioni"
            : "dj",
      name: location.name || businessProfile?.businessName || currentUser.name,
      description: location.description,
      providerZone: location.zoneLabel || location.city,
      price: Number.isFinite(amount) ? amount : 0,
      priceSuffix: "serata",
      imageUrl: location.imageUrl,
      published: false,
      updatedAt: new Date().toISOString(),
    };
    upsertManagedListing(next);
    if (businessProfile && "rateAmount" in businessProfile && Number.isFinite(amount)) {
      saveBusinessProfile({ ...businessProfile, rateAmount: amount });
    }
  }

  if (settingsPanel) {
    return (
      <ProfileSettingsView
        panel={settingsPanel}
        onClose={() => setSettingsPanel(null)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 px-1 pb-8 text-platform-text">
      <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
        {isVenue ? "Il locale" : "Il mio profilo"}
      </h1>

      <div className="relative h-40 overflow-hidden rounded-[22px] bg-platform-surface">
        {location.imageUrl ? (
          <SafeImage src={location.imageUrl} alt="" fill className="object-cover" sizes="390px" />
        ) : null}
      </div>
      <label className="text-[13px] text-platform-text-secondary">
        Foto
        <span className="mt-1 flex h-11 items-center justify-center rounded-[14px] border border-platform-border bg-platform-surface text-[14px] font-semibold text-platform-text">
          Scegli una foto
        </span>
        <input
          type="file"
          accept="image/*"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") {
                setLocation((current) => ({ ...current, imageUrl: reader.result as string }));
              }
            };
            reader.readAsDataURL(file);
          }}
          className="sr-only"
        />
      </label>
      <label className="text-[13px] text-platform-text-secondary">
        Nome
        <input
          value={location.name}
          onChange={(event) =>
            setLocation((current) => ({ ...current, name: event.target.value }))
          }
          className="mt-1 h-11 w-full rounded-[14px] border border-platform-border bg-platform-surface px-3 text-platform-text"
        />
      </label>
      <label className="text-[13px] text-platform-text-secondary">
        Descrizione
        <textarea
          value={location.description}
          onChange={(event) =>
            setLocation((current) => ({ ...current, description: event.target.value }))
          }
          className="mt-1 min-h-24 w-full rounded-[14px] border border-platform-border bg-platform-surface px-3 py-2 text-platform-text"
        />
      </label>

      {isVenue ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {traitFields.map((trait) => (
              <label
                key={trait.id}
                className="rounded-[14px] border border-platform-border bg-platform-surface px-3 py-2.5"
              >
                <span className="text-[12px] text-platform-text-secondary">{trait.label}</span>
                <input
                  value={traits[trait.id] ?? trait.value}
                  onChange={(event) =>
                    setTraits((current) => ({
                      ...current,
                      [trait.id]: event.target.value,
                    }))
                  }
                  className="mt-1 w-full bg-transparent text-[14px] font-semibold text-platform-text outline-none"
                />
              </label>
            ))}
          </div>
          <label className="text-[13px] text-platform-text-secondary">
            Servizi inclusi
            <textarea
              value={location.includedServices.join("\n")}
              onChange={(event) =>
                setLocation((current) => ({
                  ...current,
                  includedServices: event.target.value
                    .split("\n")
                    .map((item) => item.trim())
                    .filter(Boolean),
                }))
              }
              className="mt-1 min-h-24 w-full rounded-[14px] border border-platform-border bg-platform-surface px-3 py-2 text-platform-text"
            />
          </label>
          <label className="text-[13px] text-platform-text-secondary">
            Prezzo evento
            <input
              type="number"
              value={location.eventPrice ?? location.hourlyPrice}
              onChange={(event) =>
                setLocation((current) => ({
                  ...current,
                  eventPrice: Number(event.target.value),
                  hourlyPrice: Number(event.target.value),
                }))
              }
              className="mt-1 h-11 w-full rounded-[14px] border border-platform-border bg-platform-surface px-3 text-platform-text"
            />
          </label>
          <button
            type="button"
            onClick={saveVenue}
            className="h-12 rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse"
          >
            Salva il locale
          </button>
        </>
      ) : (
        <>
          <label className="text-[13px] text-platform-text-secondary">
            Prezzo a serata
            <input
              type="number"
              value={servicePrice}
              onChange={(event) => setServicePrice(event.target.value)}
              className="mt-1 h-11 w-full rounded-[14px] border border-platform-border bg-platform-surface px-3 text-platform-text"
            />
          </label>
          <button
            type="button"
            onClick={saveService}
            className="h-12 rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-ink-inverse"
          >
            Salva il profilo
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => setSettingsPanel("settings")}
        className="h-12 rounded-full border border-platform-border text-[14px] font-semibold"
      >
        Impostazioni account
      </button>
      <button
        type="button"
        onClick={() => switchAccount("account-guest")}
        className="h-12 rounded-full border border-platform-border text-[14px] font-semibold text-platform-text-secondary"
      >
        Esci dall&apos;account
      </button>
    </div>
  );
}
