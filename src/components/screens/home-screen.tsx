"use client";

import { PlatformButton } from "@/components/platform/button";
import { DjCard } from "@/components/explore/dj-card";
import { LocationCard } from "@/components/explore/location-card";
import { DemoHomeLockedDim } from "@/components/demo/demo-confy-guide";
import { DemoHomeCreateWrap } from "@/components/demo/demo-home-tip";
import { ScopriScreen } from "@/components/screens/scopri-screen";
import { HorizontalTouchScroll } from "@/components/ui/horizontal-touch-scroll";
import { queueExploreCategory } from "@/lib/explore-category-queue";
import { useAppState } from "@/context/app-state-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { DEMO_PRIMARY_BUTTON } from "@/lib/demo/buttons";
import { withDemoShell } from "@/lib/demo/shell";
import { replaceHomeHref } from "@/lib/home-navigation";
import { buildLocationHrefFromCriteria } from "@/lib/location-href";
import { MOCK_LOCATIONS } from "@/lib/mock/locations";
import {
  SERVICE_PROVIDERS,
  type ServiceProvider,
} from "@/lib/mock/service-providers";
import { useLocale } from "@/context/locale-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import {
  isManagedListingLive,
  type ManagedServiceListing,
} from "@/types/admin";
import type { ExploreCategory, Location } from "@/types/location";
import type { PartyCriteria } from "@/types/party-criteria";
import { ArrowRight, Bell, Building2, Cake, Camera, Disc3, Gift, ShieldCheck, UtensilsCrossed } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

const PartyWizard = dynamic(
  () => import("@/components/home/party-wizard").then((mod) => mod.PartyWizard),
  { loading: () => null },
);

function managedListingToDj(listing: ManagedServiceListing): ServiceProvider {
  return {
    id: listing.id,
    category: "dj",
    name: listing.name,
    description: listing.description,
    providerZone: listing.providerZone,
    price: listing.price,
    priceSuffix: listing.priceSuffix,
    imageUrl: listing.imageUrl,
    galleryImageUrls: listing.galleryImageUrls,
    musicTypes: listing.musicTypes,
    partyTypes: listing.partyTypes,
  };
}

const HOME_PARTY_PICKS: {
  id: ExploreCategory;
  label: string;
  icon: typeof Building2;
  tint: string;
}[] = [
  { id: "locali", label: "Location", icon: Building2, tint: "bg-brand-teal/20 text-brand-teal" },
  { id: "dj", label: "DJ", icon: Disc3, tint: "bg-brand-pink/20 text-brand-pink" },
  { id: "fotografo", label: "Fotografo", icon: Camera, tint: "bg-[#4A8FE7]/20 text-[#8EB6F2]" },
  { id: "altri", label: "Torta", icon: Cake, tint: "bg-[#E8A54B]/20 text-[#E8A54B]" },
  { id: "altri", label: "Security", icon: ShieldCheck, tint: "bg-brand-teal/20 text-brand-teal" },
  { id: "altri", label: "Catering", icon: UtensilsCrossed, tint: "bg-brand-pink/20 text-brand-pink" },
  { id: "decorazioni", label: "Decorazioni", icon: Gift, tint: "bg-[#2BB673]/20 text-[#3DDB8C]" },
];

function buildDjHrefFromCriteria(djId: string, criteria: PartyCriteria): string {
  const params = new URLSearchParams();
  params.set("category", "dj");
  if (criteria.guestCount) {
    params.set("guestCount", String(criteria.guestCount));
  }
  if (criteria.dates.length > 0) {
    params.set("dates", criteria.dates.join(","));
  }
  if (criteria.dateFrom) params.set("dateFrom", criteria.dateFrom);
  if (criteria.dateTo) params.set("dateTo", criteria.dateTo);
  return `/service/${djId}?${params.toString()}`;
}

export function HomeScreen() {
  const { isDemoMode } = useDemoMode();
  if (!isDemoMode) return <ScopriScreen />;
  return <DemoHomeScreen />;
}

function DemoHomeScreen() {
  const { t } = useLocale();
  const { criteria, servicesStepRequest } = usePartyCriteria();
  const { isDemoMode, dismissHomeTip } = useDemoMode();
  const { setTab } = useTabNavigation();
  const { hasUnreadNotifications, hasUnreadProfileComms } = useInboxBadge();
  const {
    events,
    favoriteLocationIds,
    favoriteServiceIds,
    managedListings,
    toggleFavoriteLocation,
    toggleFavoriteService,
  } = useAppState();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStart, setWizardStart] = useState<"services" | null>(null);
  const seenServicesRequest = useRef(0);

  useEffect(() => {
    if (
      servicesStepRequest === 0 ||
      servicesStepRequest === seenServicesRequest.current
    ) {
      return;
    }
    seenServicesRequest.current = servicesStepRequest;
    setWizardStart("services");
    setWizardOpen(true);
  }, [servicesStepRequest]);

  function openPartyPick(category: ExploreCategory) {
    if (isDemoMode) {
      dismissHomeTip();
      setWizardStart(null);
      setWizardOpen(true);
      return;
    }
    queueExploreCategory(category);
    setTab("explore");
    replaceHomeHref(withDemoShell(`/?tab=explore&category=${category}`, false));
  }

  function handleToggleFavorite(id: string) {
    toggleFavoriteLocation(id);
  }

  function handleToggleFavoriteDj(id: string) {
    toggleFavoriteService(id);
  }

  const suggestedLocations = useMemo(() => {
    const byId = new Map<string, Location>();
    for (const loc of MOCK_LOCATIONS) byId.set(loc.id, loc);
    for (const listing of managedListings) {
      if (
        listing.category === "locali" &&
        isManagedListingLive(listing) &&
        "location" in listing
      ) {
        byId.set(listing.location.id, listing.location);
      }
    }

    const favorites = favoriteLocationIds
      .map((id) => byId.get(id))
      .filter((loc): loc is Location => Boolean(loc));

    const fromEvents = events
      .map((event) =>
        event.locationId ? byId.get(event.locationId) : undefined,
      )
      .filter((loc): loc is Location => Boolean(loc));

    const rest = [...byId.values()].sort(
      (a, b) => b.contactsBeenHere.count - a.contactsBeenHere.count,
    );

    const merged = [...favorites, ...fromEvents, ...rest];
    const unique: Location[] = [];
    const seen = new Set<string>();
    for (const loc of merged) {
      if (seen.has(loc.id)) continue;
      seen.add(loc.id);
      unique.push(loc);
      if (unique.length >= 8) break;
    }
    return unique;
  }, [events, favoriteLocationIds, managedListings]);

  const suggestedDjs = useMemo(() => {
    const byId = new Map<string, ServiceProvider>();
    for (const service of SERVICE_PROVIDERS) {
      if (service.category === "dj") byId.set(service.id, service);
    }
    for (const listing of managedListings) {
      if (listing.category === "dj" && isManagedListingLive(listing)) {
        byId.set(listing.id, managedListingToDj(listing));
      }
    }

    const favorites = favoriteServiceIds
      .map((id) => byId.get(id))
      .filter((dj): dj is ServiceProvider => Boolean(dj));

    const fromEvents = events.flatMap((event) =>
      event.services
        .filter((service) => service.category === "dj")
        .map((service) => {
          const needle = service.providerName.trim().toLowerCase();
          return [...byId.values()].find(
            (dj) => dj.name.trim().toLowerCase() === needle,
          );
        }),
    ).filter((dj): dj is ServiceProvider => Boolean(dj));

    const rest = [...byId.values()];
    const merged = [...favorites, ...fromEvents, ...rest];
    const unique: ServiceProvider[] = [];
    const seen = new Set<string>();
    for (const dj of merged) {
      if (seen.has(dj.id)) continue;
      seen.add(dj.id);
      unique.push(dj);
      if (unique.length >= 8) break;
    }
    return unique;
  }, [events, favoriteServiceIds, managedListings]);

  return (
    <div className="min-w-0 w-full max-w-full space-y-5 lg:space-y-6">
      {isDemoMode ? (
        <h1 className="flex min-w-0 max-w-full items-baseline justify-center gap-[0.16em] font-[family-name:var(--font-brand)] text-[1.75rem] font-bold tracking-tight text-white">
          <span className="shrink-0">
            <span className="text-brand-teal">V</span>ibe
            <span className="text-brand-pink">U</span>p
          </span>
          <span className="inline-block shrink-0 font-[family-name:var(--font-events-script)] text-[1.15rem] font-medium leading-none text-white">
            events
          </span>
        </h1>
      ) : (
        <div className="flex min-w-0 items-center justify-between gap-3">
          <h1 className="flex min-w-0 items-baseline gap-[0.16em] font-[family-name:var(--font-brand)] text-[1.75rem] font-bold tracking-tight text-white">
            <span className="shrink-0">
              <span className="text-brand-teal">V</span>ibe
              <span className="text-brand-pink">U</span>p
            </span>
            <span className="inline-block shrink-0 font-[family-name:var(--font-events-script)] text-[1.15rem] font-medium leading-none text-white">
              events
            </span>
          </h1>
          <button
            type="button"
            onClick={() => setTab("notifications")}
            className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-platform-border bg-platform-surface text-platform-text"
            aria-label={
              hasUnreadNotifications || hasUnreadProfileComms
                ? t("Notifiche, nuove notifiche")
                : t("Notifiche")
            }
          >
            <Bell className="h-5 w-5" strokeWidth={2} aria-hidden />
            {hasUnreadNotifications || hasUnreadProfileComms ? (
              <span
                className="absolute right-2 top-2 h-2 w-2 rounded-full bg-platform-pink"
                aria-hidden
              />
            ) : null}
          </button>
        </div>
      )}

      <section className="min-w-0 max-w-full rounded-2xl border border-brand-teal/25 bg-brand-teal/10 p-5">
        <h2 className="max-w-full text-pretty text-[2rem] font-bold leading-tight tracking-tight text-primary-black">
          {t("Organizza il tuo 18")}
        </h2>
        <p className="mt-2 text-sm font-medium text-primary-black/55">
          {t("Location, DJ, fotografo e tutto il resto. In un'unica app.")}
        </p>
        <DemoHomeCreateWrap>
          {isDemoMode ? (
            <button
              type="button"
              onClick={() => {
                setWizardStart(null);
                setWizardOpen(true);
              }}
              className={`${DEMO_PRIMARY_BUTTON} mt-4 flex h-[60px] w-full justify-between px-5 text-lg`}
            >
              {t("Crea la tua festa")}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </button>
          ) : (
            <PlatformButton
              className="mt-4 h-[52px] w-full justify-between px-5 text-lg"
              onClick={() => {
                setWizardStart(null);
                setWizardOpen(true);
              }}
            >
              {t("Crea la tua festa")}
              <ArrowRight className="h-5 w-5" aria-hidden />
            </PlatformButton>
          )}
        </DemoHomeCreateWrap>
        <DemoHomeLockedDim className="mt-4 min-w-0">
          <h3 className="text-sm font-bold text-primary-black">{t("Tutto per la tua festa")}</h3>
          <HorizontalTouchScroll className="mt-2 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-2">
              {HOME_PARTY_PICKS.map((pick) => {
                const Icon = pick.icon;
                return (
                  <button
                    key={pick.label}
                    type="button"
                    onClick={() => openPartyPick(pick.id)}
                    className="flex h-24 w-[84px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-surface px-1"
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${pick.tint}`}>
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="text-center text-[11px] font-bold leading-tight text-primary-black">
                      {t(pick.label)}
                    </span>
                  </button>
                );
              })}
            </div>
          </HorizontalTouchScroll>
        </DemoHomeLockedDim>
      </section>

      <DemoHomeLockedDim className="min-w-0 max-w-full">
      <section className="min-w-0 max-w-full space-y-3">
        <h2 className="text-lg font-bold text-primary-black">
          {t("Location suggerite per te")}
        </h2>
        <HorizontalTouchScroll className="pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max gap-3">
          {suggestedLocations.map((location, index) => (
            <div
              key={location.id}
              className="w-[16.5rem] shrink-0"
            >
              <LocationCard
                location={location}
                priority={index === 0}
                href={buildLocationHrefFromCriteria(location.id, criteria)}
                isFavorite={favoriteLocationIds.includes(location.id)}
                isCompareSelected={false}
                showCompare={false}
                onToggleFavorite={handleToggleFavorite}
                onToggleCompare={() => undefined}
              />
            </div>
          ))}
          </div>
        </HorizontalTouchScroll>
      </section>

      {suggestedDjs.length > 0 ? (
        <section className="min-w-0 max-w-full space-y-3">
          <h2 className="text-lg font-bold text-primary-black">
            {t("DJ suggeriti per te")}
          </h2>
          <HorizontalTouchScroll className="pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-3">
            {suggestedDjs.map((dj) => (
              <div
                key={dj.id}
                className="w-[16.5rem] shrink-0"
              >
                <DjCard
                  dj={dj}
                  href={buildDjHrefFromCriteria(dj.id, criteria)}
                  isFavorite={favoriteServiceIds.includes(dj.id)}
                  onToggleFavorite={handleToggleFavoriteDj}
                />
              </div>
            ))}
            </div>
          </HorizontalTouchScroll>
        </section>
      ) : null}
      </DemoHomeLockedDim>

      <PartyWizard
        open={wizardOpen}
        startStep={wizardStart}
        onClose={() => {
          setWizardOpen(false);
          setWizardStart(null);
        }}
      />
    </div>
  );
}
