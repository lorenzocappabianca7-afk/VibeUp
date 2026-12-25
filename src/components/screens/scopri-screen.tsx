"use client";

import { CompareFavorites } from "@/components/explore/compare-favorites";
import { ExploreFiltersSheet } from "@/components/explore/explore-filters-sheet";
import { HorizontalTouchScroll } from "@/components/ui/horizontal-touch-scroll";
import { SafeImage } from "@/components/ui/safe-image";
import { SoftNavLink } from "@/components/navigation/soft-nav-link";
import { ScopriLocationCard } from "@/components/screens/scopri-location-card";
import { PlatformButton } from "@/components/platform/button";
import { PlatformChip } from "@/components/platform/chip";
import { useAccountGate } from "@/context/account-gate-context";
import { useAppState } from "@/context/app-state-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { useInboxBadge } from "@/context/inbox-badge-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { formatBudgetBandsLabel } from "@/lib/demo/budget-label";
import {
  clearQueuedExploreCategory,
  hasQueuedExploreCategory,
  takeQueuedExploreCategory,
} from "@/lib/explore-category-queue";
import { partyServiceLabel } from "@/lib/included-party-services";
import { formatLongDate } from "@/lib/locale/format";
import { buildLocationHrefFromCriteria } from "@/lib/location-href";
import { estimateLocationFilteredCostRange } from "@/lib/location-preview-price";
import { type ServiceProvider } from "@/lib/mock/service-providers";
import { rankLocationsByKeywords } from "@/lib/rank-locations-by-keywords";
import { cn, formatCurrency } from "@/lib/utils";
import {
  getManagedListingStatus,
  type ManagedLocationListing,
} from "@/types/admin";
import {
  DEFAULT_EXPLORE_FILTERS,
  DEFAULT_SERVICE_EXPLORE_FILTERS,
  type ExploreFilters,
  type Location,
  type ServiceExploreFilters,
} from "@/types/location";
import {
  partyCriteriaRankingText,
  type PartyCriteria,
} from "@/types/party-criteria";
import {
  ArrowRight,
  Bell,
  Cake,
  Calendar,
  Camera,
  CircleDot,
  Disc3,
  Euro,
  Gift,
  GitCompareArrows,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const PartyWizard = dynamic(
  () => import("@/components/home/party-wizard").then((mod) => mod.PartyWizard),
  { loading: () => null },
);

type ScopriPick =
  | "locali"
  | "dj"
  | "fotografo"
  | "torta"
  | "decorazioni"
  | "security"
  | "catering";

const SCOPRI_PICKS: { id: ScopriPick; label: string }[] = [
  { id: "locali", label: "Location" },
  { id: "dj", label: "DJ" },
  { id: "fotografo", label: "Fotografo" },
  { id: "torta", label: "Torta" },
  { id: "decorazioni", label: "Decorazioni" },
  { id: "security", label: "Security" },
  { id: "catering", label: "Catering" },
];

function parseScopriPick(value: string | null): ScopriPick | null {
  if (
    value === "locali" ||
    value === "dj" ||
    value === "fotografo" ||
    value === "decorazioni"
  ) {
    return value;
  }
  if (value === "altri" || value === "torta") return "torta";
  if (value === "security") return "security";
  if (value === "catering") return "catering";
  return null;
}

function exploreCategoryForPick(pick: ScopriPick) {
  if (pick === "torta" || pick === "security" || pick === "catering") {
    return "altri" as const;
  }
  return pick;
}

function matchesServicePick(service: ServiceProvider, pick: ScopriPick) {
  if (pick === "dj") return service.category === "dj";
  if (pick === "fotografo") return service.category === "fotografo";
  if (pick === "decorazioni") return service.category === "decorazioni";
  if (pick === "torta") {
    return (
      service.category === "altri" &&
      /tort|pasticcer/i.test(`${service.name} ${service.description}`)
    );
  }
  if (pick === "security") {
    return (
      service.category === "altri" &&
      /sicur|security|buttafuori|guard/i.test(
        `${service.name} ${service.description}`,
      )
    );
  }
  if (pick === "catering") {
    return (
      service.category === "altri" &&
      /catering|buffet/i.test(`${service.name} ${service.description}`)
    );
  }
  return false;
}

function locationMatchesQuery(location: Location, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    location.name.toLowerCase().includes(needle) ||
    location.city.toLowerCase().includes(needle) ||
    location.comune.toLowerCase().includes(needle) ||
    location.address.toLowerCase().includes(needle) ||
    location.zoneLabel.toLowerCase().includes(needle)
  );
}

function serviceMatchesQuery(service: ServiceProvider, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return (
    service.name.toLowerCase().includes(needle) ||
    service.description.toLowerCase().includes(needle) ||
    service.providerZone.toLowerCase().includes(needle)
  );
}

function applyLocationFilters(
  locations: Location[],
  filters: ExploreFilters,
  filtersOn: boolean,
  criteria: PartyCriteria,
  hasAppliedCriteria: boolean,
) {
  const guestCount = hasAppliedCriteria
    ? criteria.guestCount
    : filtersOn
      ? filters.guestCount
      : null;
  return locations.filter((location) => {
    if (
      guestCount != null &&
      location.capacity > 0 &&
      location.capacity < guestCount
    ) {
      return false;
    }
    if (!filtersOn) return true;
    if (filters.partyType && !location.partyTypes.includes(filters.partyType)) {
      return false;
    }
    if (!filters.allPiemonte && filters.selectedComune) {
      const comune = filters.selectedComune.toLowerCase();
      if (
        location.comune.toLowerCase() !== comune &&
        location.city.toLowerCase() !== comune
      ) {
        return false;
      }
    }
    if (filters.geoArea && location.geoArea !== filters.geoArea) return false;
    if (filters.district && location.district !== filters.district) return false;
    if (filters.zone && location.zone !== filters.zone) return false;
    const cost = estimateLocationFilteredCostRange(
      location,
      hasAppliedCriteria ? criteria : null,
    );
    if (cost.min > filters.maxHourlyPrice) return false;
    if (cost.max < filters.minHourlyPrice) return false;
    return true;
  });
}

function countActiveFilters(filters: ExploreFilters, filtersOn: boolean) {
  if (!filtersOn) return 0;
  let count = 0;
  if (filters.partyType) count += 1;
  if (!filters.allPiemonte && filters.selectedComune) count += 1;
  if (filters.geoArea) count += 1;
  if (filters.district) count += 1;
  if (filters.zone) count += 1;
  if (
    filters.minHourlyPrice !== DEFAULT_EXPLORE_FILTERS.minHourlyPrice ||
    filters.maxHourlyPrice !== DEFAULT_EXPLORE_FILTERS.maxHourlyPrice
  ) {
    count += 1;
  }
  if (filters.guestCount !== DEFAULT_EXPLORE_FILTERS.guestCount) count += 1;
  if (filters.dates.length > 0) count += 1;
  if (filters.venuePreferences.trim()) count += 1;
  return count;
}

function UrlSync({
  onCategory,
  onView,
}: {
  onCategory: (value: string | null) => void;
  onView: (value: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const category = searchParams.get("category");
  const view = searchParams.get("view");
  useEffect(() => {
    const live = new URLSearchParams(window.location.search);
    onCategory(live.get("category") ?? category);
    onView(live.get("view") ?? view);
  }, [category, onCategory, onView, view]);
  return null;
}

export function ScopriScreen() {
  const { lang, t } = useDemoLanguage();
  const { criteria, hasAppliedCriteria, servicesStepRequest, clearCriteria } =
    usePartyCriteria();
  const { setTab, activeTab } = useTabNavigation();
  const { hasUnreadNotifications, hasUnreadProfileComms } = useInboxBadge();
  const { requireAccount } = useAccountGate();
  const {
    currentUser,
    isGuest,
    isListedAdmin,
    managedListings,
    refreshManagedListings,
    compareLocationIds,
    favoriteLocationIds,
    favoriteServiceIds,
    removeCompareLocation,
    toggleCompareLocation,
    toggleFavoriteLocation,
    toggleFavoriteService,
  } = useAppState();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStart, setWizardStart] = useState<"services" | null>(null);
  const seenServicesRequest = useRef(0);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [pick, setPick] = useState<ScopriPick>("locali");
  const [showAllLocations, setShowAllLocations] = useState(false);
  const [view, setView] = useState<"list" | "compare">("list");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filtersOn, setFiltersOn] = useState(false);
  const [filters, setFilters] = useState<ExploreFilters>(DEFAULT_EXPLORE_FILTERS);
  const [serviceFilters, setServiceFilters] = useState<ServiceExploreFilters>(
    DEFAULT_SERVICE_EXPLORE_FILTERS,
  );
  const [catalogLocations, setCatalogLocations] = useState<Location[]>([]);
  const [catalogServices, setCatalogServices] = useState<ServiceProvider[]>([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [urlCategory, setUrlCategory] = useState<string | null>(null);
  const [urlView, setUrlView] = useState<string | null>(null);

  const onCategoryParam = useCallback((value: string | null) => {
    setUrlCategory(value);
  }, []);
  const onViewParam = useCallback((value: string | null) => {
    setUrlView(value);
  }, []);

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

  useEffect(() => {
    const next = parseScopriPick(urlCategory);
    if (next) {
      setPick(next);
      setShowAllLocations(next === "locali");
    }
    if (urlView === "compare") setView("compare");
  }, [urlCategory, urlView]);

  useEffect(() => {
    const applyQueued = () => {
      if (!hasQueuedExploreCategory()) return;
      const queued = takeQueuedExploreCategory();
      const next = parseScopriPick(queued);
      if (!next) return;
      setPick(next);
      setShowAllLocations(true);
      setView("list");
    };
    applyQueued();
    window.addEventListener("vibeup-explore-category", applyQueued);
    return () => window.removeEventListener("vibeup-explore-category", applyQueued);
  }, [activeTab]);

  useEffect(() => {
    function resetScopri() {
      clearQueuedExploreCategory();
      clearCriteria();
      setQuery("");
      setPick("locali");
      setShowAllLocations(false);
      setView("list");
      setFiltersOpen(false);
      setFiltersOn(false);
      setFilters(DEFAULT_EXPLORE_FILTERS);
      setServiceFilters(DEFAULT_SERVICE_EXPLORE_FILTERS);
      setWizardOpen(false);
      setWizardStart(null);
      setUrlCategory(null);
      setUrlView(null);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }
    window.addEventListener("vibeup-scopri-reset", resetScopri);
    return () => window.removeEventListener("vibeup-scopri-reset", resetScopri);
  }, [clearCriteria]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/catalog/listings")
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as {
          locations?: Location[];
          services?: ServiceProvider[];
        };
        if (!cancelled && Array.isArray(payload.locations)) {
          setCatalogLocations(payload.locations);
        }
        if (!cancelled && Array.isArray(payload.services)) {
          setCatalogServices(payload.services);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setCatalogReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (isGuest) return;
    void refreshManagedListings();
  }, [isGuest, refreshManagedListings]);

  const previewDraftIds = useMemo(() => {
    const ids = new Set<string>();
    if (isGuest) return ids;
    for (const listing of managedListings) {
      if (listing.category !== "locali") continue;
      if (getManagedListingStatus(listing) === "published") continue;
      const owned =
        listing.ownerId === currentUser.id ||
        listing.ownerEmail?.trim().toLowerCase() ===
          currentUser.email.trim().toLowerCase();
      if (owned || isListedAdmin) ids.add(listing.location.id);
    }
    return ids;
  }, [currentUser.email, currentUser.id, isGuest, isListedAdmin, managedListings]);

  const allLocations = useMemo(() => {
    const extras = managedListings
      .filter(
        (listing): listing is ManagedLocationListing =>
          listing.category === "locali" && previewDraftIds.has(listing.location.id),
      )
      .map((listing) => listing.location);
    const seen = new Set(catalogLocations.map((location) => location.id));
    return [
      ...extras.filter((location) => !seen.has(location.id)),
      ...catalogLocations,
    ];
  }, [catalogLocations, managedListings, previewDraftIds]);
  const allServices = catalogServices;

  const searching = deferredQuery.trim().length > 0;
  const browsing =
    searching ||
    showAllLocations ||
    hasAppliedCriteria ||
    filtersOn ||
    pick !== "locali" ||
    view === "compare";

  const locationResults = useMemo(() => {
    const filtered = applyLocationFilters(
      allLocations.filter((location) => locationMatchesQuery(location, deferredQuery)),
      filters,
      filtersOn,
      criteria,
      hasAppliedCriteria,
    );
    const ranked = rankLocationsByKeywords(
      filtered,
      hasAppliedCriteria ? partyCriteriaRankingText(criteria) : "",
    );
    return ranked;
  }, [
    allLocations,
    criteria,
    deferredQuery,
    filters,
    filtersOn,
    hasAppliedCriteria,
  ]);

  const serviceResults = useMemo(() => {
    const picks: ScopriPick[] = searching
      ? ["dj", "fotografo", "torta", "decorazioni", "security", "catering"]
      : pick === "locali"
        ? []
        : [pick];
    return allServices.filter((service) => {
      if (!picks.some((item) => matchesServicePick(service, item))) return false;
      if (!serviceMatchesQuery(service, deferredQuery)) return false;
      if (
        service.category === "dj" &&
        serviceFilters.musicType &&
        !(service.musicTypes ?? []).includes(serviceFilters.musicType)
      ) {
        return false;
      }
      if (
        serviceFilters.partyType &&
        !(service.partyTypes ?? []).includes(serviceFilters.partyType)
      ) {
        return false;
      }
      return true;
    });
  }, [
    allServices,
    deferredQuery,
    pick,
    searching,
    serviceFilters.musicType,
    serviceFilters.partyType,
    showAllLocations,
  ]);

  const suggestedLocations = useMemo(() => {
    const favorites = favoriteLocationIds
      .map((id) => allLocations.find((location) => location.id === id))
      .filter((location): location is Location => Boolean(location));
    const rest = [...allLocations];
    const merged = [...favorites, ...rest];
    const unique: Location[] = [];
    const seen = new Set<string>();
    for (const location of merged) {
      if (seen.has(location.id)) continue;
      seen.add(location.id);
      unique.push(location);
      if (unique.length >= 8) break;
    }
    return unique;
  }, [allLocations, favoriteLocationIds]);

  const compareLocations = useMemo(
    () =>
      compareLocationIds
        .map((id) => allLocations.find((location) => location.id === id))
        .filter((location): location is Location => Boolean(location)),
    [allLocations, compareLocationIds],
  );

  const chips = useMemo(() => {
    if (!hasAppliedCriteria) return [];
    const next: string[] = [];
    for (const value of criteria.dates) next.push(formatLongDate(lang, value));
    if (criteria.guestCount) {
      next.push(
        criteria.guestCount === 1
          ? t("1 invitato")
          : t("{count} invitati").replaceAll("{count}", String(criteria.guestCount)),
      );
    }
    for (const serviceId of criteria.partyServices) {
      next.push(partyServiceLabel(serviceId, lang));
    }
    const budgetLabel = criteria.budgetBands.length
      ? formatBudgetBandsLabel(criteria.budgetBands, lang)
      : "";
    if (budgetLabel) next.push(budgetLabel);
    return next;
  }, [criteria, hasAppliedCriteria, lang, t]);

  const firstName = currentUser.name.trim().split(/\s+/)[0] ?? "";
  const greeting =
    !isGuest && firstName
      ? t("Ciao {nome}").replaceAll("{nome}", firstName)
      : null;

  function handleToggleFavoriteLocation(id: string) {
    if (favoriteLocationIds.includes(id)) {
      toggleFavoriteLocation(id);
      return;
    }
    requireAccount(
      () => toggleFavoriteLocation(id),
      "Per salvare un locale tra i preferiti crea un account.",
    );
  }

  function handleToggleFavoriteService(id: string) {
    if (favoriteServiceIds.includes(id)) {
      toggleFavoriteService(id);
      return;
    }
    requireAccount(
      () => toggleFavoriteService(id),
      "Per salvare un servizio tra i preferiti crea un account.",
    );
  }

  function openPick(next: ScopriPick) {
    setPick(next);
    setShowAllLocations(true);
    setView("list");
  }

  function buildServiceHref(service: ServiceProvider) {
    const params = new URLSearchParams();
    params.set("category", service.category);
    params.set("hours", "4");
    if (criteria.guestCount) params.set("guestCount", String(criteria.guestCount));
    if (criteria.dateFrom) params.set("dateFrom", criteria.dateFrom);
    if (criteria.dateTo) params.set("dateTo", criteria.dateTo);
    return `/service/${service.id}?${params.toString()}`;
  }

  const showLocationList =
    view !== "compare" &&
    (pick === "locali" || searching) &&
    (browsing || hasAppliedCriteria);
  const showServiceList =
    view !== "compare" &&
    (pick !== "locali" || searching) &&
    !(searching && pick === "locali" && serviceResults.length === 0);
  const filterCount = countActiveFilters(filters, filtersOn);

  return (
    <div className="min-w-0 w-full max-w-full space-y-4 pb-4">
      <Suspense fallback={null}>
        <UrlSync onCategory={onCategoryParam} onView={onViewParam} />
      </Suspense>

      <div className="flex min-w-0 items-center justify-between gap-3">
        <h1 className="flex min-w-0 items-baseline gap-[0.16em] font-[family-name:var(--font-brand)] text-[24px] font-extrabold tracking-tight text-platform-text">
          <span className="shrink-0">
            <span className="text-platform-teal">V</span>ibe
            <span className="text-platform-pink">U</span>p
          </span>
          <span className="inline-block shrink-0 font-[family-name:var(--font-events-script)] text-[16px] font-medium leading-none text-platform-text">
            events
          </span>
        </h1>
        <button
          type="button"
          onClick={() => setTab("notifications")}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-platform-border bg-platform-surface-2 text-platform-text"
          aria-label={
            hasUnreadNotifications || hasUnreadProfileComms
              ? t("Notifiche, nuove notifiche")
              : t("Notifiche")
          }
        >
          <Bell className="h-5 w-5" strokeWidth={1.8} aria-hidden />
          {hasUnreadNotifications || hasUnreadProfileComms ? (
            <span
              className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full border-2 border-platform-surface-2 bg-platform-pink"
              aria-hidden
            />
          ) : null}
        </button>
      </div>

      <div className="flex flex-col gap-1">
        {greeting ? (
          <p className="text-[15px] text-platform-text-secondary">{greeting}</p>
        ) : null}
        <h2 className="font-[family-name:var(--font-brand)] text-[28px] font-extrabold leading-[1.1] tracking-[-0.8px] text-platform-text">
          {t("Il tuo 18,")}{" "}
          <span className="text-platform-pink">{t("senza stress.")}</span>
        </h2>
      </div>

      <label className="flex h-[50px] items-center gap-2.5 rounded-[16px] border border-platform-border bg-platform-surface px-1.5 pl-4">
        <Search className="h-[18px] w-[18px] shrink-0 text-platform-text-secondary" aria-hidden />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (event.target.value.trim()) setShowAllLocations(true);
          }}
          placeholder={t("Cerca location, DJ, fotografi…")}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-platform-text outline-none placeholder:text-platform-text-secondary"
        />
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          className="relative flex h-[38px] w-[38px] items-center justify-center rounded-[12px] bg-platform-divider text-platform-text"
          aria-label={t("Filtri")}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden />
          {filterCount > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-platform-pink px-1 text-[10px] font-bold text-platform-bg">
              {filterCount}
            </span>
          ) : null}
        </button>
      </label>

      {!browsing ? (
        <section className="flex flex-col gap-3.5 rounded-[22px] border border-platform-border bg-platform-surface p-[18px]">
          <div>
            <h3 className="font-[family-name:var(--font-brand)] text-[19px] font-extrabold text-platform-text">
              {t("Crea la tua festa")}
            </h3>
            <p className="mt-1 text-[13.5px] leading-[1.4] text-platform-text-secondary">
              {t("4 domande, 1 minuto. Ti mostriamo solo quello che fa per te.")}
            </p>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { label: "Data", icon: Calendar },
                { label: "Invitati", icon: Users },
                { label: "Servizi", icon: CircleDot },
                { label: "Budget", icon: Euro },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <span
                  key={item.label}
                  className="flex flex-col items-center gap-1.5 text-[11.5px] text-[#C9CAD0]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-platform-teal-muted">
                    <Icon className="h-[17px] w-[17px] text-platform-teal" aria-hidden />
                  </span>
                  {t(item.label)}
                </span>
              );
            })}
          </div>
          <PlatformButton
            className="h-[50px] w-full"
            onClick={() => {
              setWizardStart(null);
              setWizardOpen(true);
            }}
          >
            {t("Inizia")}
            <ArrowRight className="h-4 w-4" strokeWidth={2.8} aria-hidden />
          </PlatformButton>
        </section>
      ) : null}

      <HorizontalTouchScroll className="-mr-4 pb-1 lg:mr-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max gap-2 pr-4 lg:pr-0">
          {SCOPRI_PICKS.map((item) => {
            const selected = searching
              ? false
              : !browsing
                ? item.id === "locali"
                : pick === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openPick(item.id)}
                className={cn(
                  "flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13.5px]",
                  selected
                    ? "bg-platform-text font-semibold text-platform-bg"
                    : "border border-platform-border font-medium text-[#C9CAD0]",
                )}
              >
                {t(item.label)}
              </button>
            );
          })}
        </div>
      </HorizontalTouchScroll>

      {hasAppliedCriteria ? (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <PlatformChip key={chip}>{chip}</PlatformChip>
          ))}
          <button
            type="button"
            onClick={() => {
              setWizardStart(null);
              setWizardOpen(true);
            }}
            className="text-[13.5px] font-semibold text-platform-teal"
          >
            {t("Modifica")}
          </button>
        </div>
      ) : null}

      {!browsing ? (
        catalogReady && allLocations.length === 0 ? (
          <section className="rounded-[22px] border border-platform-border bg-platform-surface px-5 py-8 text-center">
            <h2 className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold text-platform-text">
              Stiamo aggiungendo i locali di Torino
            </h2>
            <p className="mt-2 text-[14.5px] leading-[1.45] text-platform-text-secondary">
              Intanto crea la tua festa: ti avvisiamo appena ci sono location per te.
            </p>
            <PlatformButton
              className="mt-5 h-[50px] w-full"
              onClick={() => {
                setWizardStart(null);
                setWizardOpen(true);
              }}
            >
              Crea la tua festa
            </PlatformButton>
          </section>
        ) : (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-[family-name:var(--font-brand)] text-[19px] font-extrabold text-platform-text">
              {t("Location per te")}
            </h2>
            <button
              type="button"
              onClick={() => openPick("locali")}
              className="text-[13.5px] font-semibold text-platform-teal"
            >
              {t("Vedi tutte")}
            </button>
          </div>
          <HorizontalTouchScroll className="-mr-4 lg:mr-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex w-max gap-3 pr-4 lg:grid lg:w-full lg:max-w-none lg:grid-cols-2 lg:gap-5 lg:pr-0 xl:grid-cols-3">
              {suggestedLocations.map((location, index) => (
                <div key={location.id} className="min-w-0 lg:w-full">
                  <ScopriLocationCard
                    location={location}
                    href={buildLocationHrefFromCriteria(location.id, criteria)}
                    isFavorite={favoriteLocationIds.includes(location.id)}
                    isCompareSelected={compareLocationIds.includes(location.id)}
                    preview={previewDraftIds.has(location.id)}
                    priority={index === 0}
                    layout="carousel"
                    onToggleFavorite={handleToggleFavoriteLocation}
                    onToggleCompare={toggleCompareLocation}
                  />
                </div>
              ))}
            </div>
          </HorizontalTouchScroll>
        </section>
        )
      ) : null}

      {browsing && pick === "locali" && view !== "compare" ? (
        <div className="flex rounded-[16px] border border-platform-border bg-platform-surface p-1">
          <button
            type="button"
            onClick={() => setView("list")}
            className={cn(
              "flex-1 rounded-[12px] py-2.5 text-sm font-semibold",
              view === "list"
                ? "bg-platform-divider text-platform-text"
                : "text-platform-text-secondary",
            )}
          >
            {t("Location")}
          </button>
          <button
            type="button"
            onClick={() => setView("compare")}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-sm font-semibold text-platform-text-secondary"
          >
            <GitCompareArrows className="h-4 w-4" aria-hidden />
            {t("Confronta")}
            {compareLocationIds.length > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-platform-teal-muted px-1 text-[10px] font-bold text-platform-teal">
                {compareLocationIds.length}
              </span>
            ) : null}
          </button>
        </div>
      ) : null}

      {view === "compare" ? (
        <section className="space-y-3">
          <h2 className="font-[family-name:var(--font-brand)] text-[19px] font-extrabold">
            {t("Confronta location")}
          </h2>
          <CompareFavorites
            locations={compareLocations}
            onRemove={removeCompareLocation}
          />
        </section>
      ) : null}

      {showLocationList ? (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-[family-name:var(--font-brand)] text-[19px] font-extrabold">
              {locationResults.length === 1
                ? t("1 location per te")
                : t("{count} location per te").replaceAll(
                    "{count}",
                    String(locationResults.length),
                  )}
            </h2>
            {browsing && !hasAppliedCriteria ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setShowAllLocations(false);
                  setPick("locali");
                  setFiltersOn(false);
                  setFilters(DEFAULT_EXPLORE_FILTERS);
                  setView("list");
                }}
                className="text-[13.5px] font-semibold text-platform-teal"
              >
                {t("Scopri")}
              </button>
            ) : null}
          </div>
          {catalogReady && allLocations.length === 0 ? (
            <div className="rounded-[22px] border border-platform-border bg-platform-surface px-5 py-8 text-center">
              <h3 className="font-[family-name:var(--font-brand)] text-[20px] font-extrabold text-platform-text">
                Stiamo aggiungendo i locali di Torino
              </h3>
              <p className="mt-2 text-[14.5px] leading-[1.45] text-platform-text-secondary">
                Intanto crea la tua festa: ti avvisiamo appena ci sono location per te.
              </p>
              <PlatformButton
                className="mt-5 h-[50px] w-full"
                onClick={() => {
                  setWizardStart(null);
                  setWizardOpen(true);
                }}
              >
                Crea la tua festa
              </PlatformButton>
            </div>
          ) : locationResults.length > 0 ? (
            <ul className="grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {locationResults.map((location, index) => (
                <li key={location.id} className="min-w-0">
                  <ScopriLocationCard
                    location={location}
                    href={buildLocationHrefFromCriteria(location.id, criteria)}
                    isFavorite={favoriteLocationIds.includes(location.id)}
                    isCompareSelected={compareLocationIds.includes(location.id)}
                    preview={previewDraftIds.has(location.id)}
                    showCompare
                    priority={index === 0}
                    onToggleFavorite={handleToggleFavoriteLocation}
                    onToggleCompare={toggleCompareLocation}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-[20px] border border-dashed border-platform-border p-8 text-center text-sm text-platform-text-secondary">
              {t("Nessuna location corrisponde ai criteri selezionati.")}
            </p>
          )}
        </section>
      ) : null}

      {showServiceList ? (
        <section className="space-y-3">
          <h2 className="font-[family-name:var(--font-brand)] text-[19px] font-extrabold">
            {serviceResults.length === 1
              ? t("1 servizio")
              : t("{count} servizi").replaceAll("{count}", String(serviceResults.length))}
          </h2>
          {catalogReady && serviceResults.length === 0 ? (
            <p className="rounded-[20px] border border-platform-border bg-platform-surface px-4 py-8 text-center font-[family-name:var(--font-brand)] text-[18px] font-extrabold text-platform-text">
              Presto disponibili
            </p>
          ) : serviceResults.length > 0 ? (
            <ul className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {serviceResults.map((service) => (
                <li key={service.id}>
                  <article className="flex h-full flex-col gap-3 rounded-[20px] border border-platform-border bg-platform-surface p-4">
                    <SoftNavLink href={buildServiceHref(service)} className="flex gap-3">
                      <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-platform-divider">
                        {service.imageUrl ? (
                          <SafeImage
                            src={service.imageUrl}
                            alt={service.name}
                            fill
                            className="object-cover"
                            sizes="64px"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-platform-text-secondary">
                            {service.category === "fotografo" ? (
                              <Camera className="h-6 w-6" aria-hidden />
                            ) : service.category === "decorazioni" ? (
                              <Gift className="h-6 w-6" aria-hidden />
                            ) : /tort|pasticcer/i.test(service.name) ? (
                              <Cake className="h-6 w-6" aria-hidden />
                            ) : /sicur|security|guard/i.test(service.name) ? (
                              <ShieldCheck className="h-6 w-6" aria-hidden />
                            ) : (
                              <Disc3 className="h-6 w-6" aria-hidden />
                            )}
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
                          {service.name}
                        </span>
                        <span className="mt-1 line-clamp-2 text-[13px] text-platform-text-secondary">
                          {service.description}
                        </span>
                        <span className="mt-1 block text-[12px] text-platform-text-tertiary">
                          {service.providerZone}
                        </span>
                      </span>
                    </SoftNavLink>
                    <div className="mt-auto flex items-center justify-between gap-2">
                      <span className="text-[13px] font-semibold">
                        {formatCurrency(service.price)}/{service.priceSuffix}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleFavoriteService(service.id)}
                        className="text-[13px] font-semibold text-platform-teal"
                      >
                        {favoriteServiceIds.includes(service.id)
                          ? t("Nei preferiti")
                          : t("Aggiungi ai preferiti")}
                      </button>
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <ExploreFiltersSheet
        open={filtersOpen}
        activeCategory={exploreCategoryForPick(pick)}
        filters={filters}
        serviceFilters={serviceFilters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setFiltersOn(true);
          setShowAllLocations(true);
          setFiltersOpen(false);
        }}
        onApplyServiceFilters={(next) => {
          setServiceFilters(next);
          setShowAllLocations(true);
          setFiltersOpen(false);
        }}
      />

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
