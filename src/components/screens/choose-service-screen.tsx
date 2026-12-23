"use client";

import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { parseIsoDate } from "@/lib/calendar-date";
import {
  SERVICE_PROVIDERS,
  type ServiceProvider,
} from "@/lib/mock/service-providers";
import { pickPartyService, skipPartyService } from "@/lib/party-festa-store";
import { isManagedListingLive } from "@/types/admin";
import type { PartyServicePick } from "@/types/party-criteria";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

function categoryFor(service: PartyServicePick) {
  if (service === "photographer") return "fotografo";
  if (service === "dj") return "dj";
  if (service === "decorations") return "decorazioni";
  if (service === "security") return "security";
  return "altri";
}

function matchesPick(provider: ServiceProvider, pick: PartyServicePick) {
  if (pick === "dj") return provider.category === "dj";
  if (pick === "photographer") return provider.category === "fotografo";
  if (pick === "decorations") return provider.category === "decorazioni";
  if (pick === "security") {
    return /sicurezz|security|buttafuori/i.test(`${provider.name} ${provider.description}`);
  }
  if (pick === "bakery") return /tort/i.test(`${provider.name} ${provider.description}`);
  if (pick === "catering") return /catering|buffet/i.test(`${provider.name} ${provider.description}`);
  return provider.category === categoryFor(pick);
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function dateLabel(iso: string, lang: "it" | "en") {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(parsed.year, parsed.month - 1, parsed.day));
}

export function ChooseServiceScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { lang, t } = useDemoLanguage();
  const { currentUser, events, managedListings, addServiceToEvent } = useAppState();
  const userId = currentUser.id;
  const partyId = params.get("party") ?? "";
  const kind = params.get("kind") === "event" ? "event" : "request";
  const service = (params.get("service") ?? "photographer") as PartyServicePick;
  const event = events.find((item) => item.id === partyId);
  const date = event?.date ?? params.get("date") ?? "";
  const [filter, setFilter] = useState<"Consigliati" | "Prezzo" | "Stile">("Consigliati");
  const [openId, setOpenId] = useState<string | null>(null);
  const [catalogServices, setCatalogServices] = useState<ServiceProvider[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/catalog/listings")
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as { services?: ServiceProvider[] };
        if (!cancelled && Array.isArray(payload.services)) {
          setCatalogServices(payload.services);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const providers = useMemo(() => {
    const managed = managedListings.flatMap((listing) => {
      if (listing.category === "locali" || !isManagedListingLive(listing)) return [];
      return [
        {
          id: listing.id,
          category: listing.category,
          name: listing.name,
          description: listing.description,
          providerZone: listing.providerZone,
          price: listing.price,
          priceSuffix: listing.priceSuffix,
          imageUrl: listing.imageUrl,
        } satisfies ServiceProvider,
      ];
    });
    const seen = new Set<string>();
    const list = [...catalogServices, ...managed, ...SERVICE_PROVIDERS].filter((item) => {
      if (!matchesPick(item, service) || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    if (filter === "Prezzo") return [...list].sort((a, b) => a.price - b.price);
    if (filter === "Stile") {
      return [...list].sort((a, b) => a.description.localeCompare(b.description, "it"));
    }
    return list;
  }, [catalogServices, filter, managedListings, service]);

  function goBack() {
    router.push("/?tab=events");
  }

  function choose(provider: ServiceProvider) {
    pickPartyService(userId, partyId, service, {
      id: provider.id,
      name: provider.name,
      price: provider.price,
    });
    if (kind === "event") {
      addServiceToEvent(partyId, {
        id: provider.id,
        category:
          service === "photographer"
            ? "photographer"
            : service === "bakery"
              ? "bakery"
              : service === "security"
                ? "security"
                : service === "catering"
                  ? "catering"
                  : service === "decorations"
                    ? "decorations"
                    : "dj",
        name: provider.name,
        providerName: provider.name,
        status: "pending",
        amountPaid: provider.price,
      });
    }
    goBack();
  }

  function skip() {
    skipPartyService(userId, partyId, service);
    goBack();
  }

  const title =
    service === "bakery"
      ? t("Scegli la torta")
      : service === "security"
        ? t("Scegli la security")
        : service === "catering"
          ? t("Scegli il catering")
          : service === "decorations"
            ? t("Scegli le decorazioni")
            : service === "dj"
              ? t("Scegli il DJ")
              : t("Scegli il fotografo");

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-lg bg-platform-bg px-5 pb-36 pt-4 text-platform-text">
      <button
        type="button"
        onClick={goBack}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-platform-border bg-platform-surface-2"
        aria-label={t("Indietro")}
      >
        <ArrowLeft className="h-5 w-5" aria-hidden />
      </button>
      <h1 className="mt-4 font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
        {title}
      </h1>
      <p className="mt-1.5 text-[14px] text-platform-text-secondary">
        {t("Tutti liberi")}{" "}
        <b className="text-platform-text">
          {date ? dateLabel(date, lang) : t("in questa data")}
        </b>
        . {t("Prezzo per la serata.")}
      </p>

      <div className="mt-4 flex gap-2">
        {(["Consigliati", "Prezzo", "Stile"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            className={`h-[34px] rounded-full px-3.5 text-[13px] ${
              filter === item
                ? "bg-platform-text font-semibold text-ink-inverse"
                : "border border-platform-border text-[#C9CAD0]"
            }`}
          >
            {t(item)}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        {providers.length === 0 ? (
          <div className="rounded-[20px] border border-platform-border bg-platform-surface px-4 py-8 text-center">
            <p className="font-[family-name:var(--font-brand)] text-[18px] font-extrabold">
              {t("Presto disponibili")}
            </p>
            <button
              type="button"
              onClick={skip}
              className="mt-4 h-12 w-full rounded-full border-2 border-platform-teal text-[14.5px] font-bold text-platform-teal"
            >
              {t("Ce l'ho già, salta questo passo")}
            </button>
          </div>
        ) : (
          providers.map((provider) => {
            const open = openId === provider.id;
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => setOpenId(provider.id)}
                className={`rounded-[20px] bg-platform-surface p-3.5 text-left ${
                  open ? "border-2 border-platform-pink" : "border border-platform-border"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="relative flex h-[52px] w-[52px] items-center justify-center overflow-hidden rounded-full bg-platform-teal font-[family-name:var(--font-brand)] text-[18px] font-black text-ink-inverse">
                    {provider.imageUrl ? (
                      <SafeImage src={provider.imageUrl} alt="" fill className="object-cover" sizes="52px" />
                    ) : (
                      initials(provider.name)
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
                      {provider.name}
                    </span>
                    <span className="block truncate text-[13px] text-platform-text-secondary">
                      {provider.description}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
                      {provider.price} €
                    </span>
                    <span className="text-[11.5px] text-platform-text-tertiary">
                      {t("a serata")}
                    </span>
                  </span>
                </div>
                {open ? (
                  <div className="mt-3 flex gap-2">
                    <Link
                      href={`/service/${provider.id}`}
                      onClick={(event) => event.stopPropagation()}
                      className="flex h-[42px] flex-1 items-center justify-center rounded-full border border-platform-border text-[13.5px] font-semibold"
                    >
                      {t("Vedi profilo")}
                    </Link>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        event.stopPropagation();
                        choose(provider);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") choose(provider);
                      }}
                      className="flex h-[42px] flex-1 items-center justify-center rounded-full bg-platform-pink font-[family-name:var(--font-brand)] text-[13.5px] font-extrabold text-ink-inverse"
                    >
                      {t("Scegli")}
                    </span>
                  </div>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      {providers.length > 0 ? (
        <div className="fixed inset-x-0 bottom-0 mx-auto max-w-lg border-t border-platform-border bg-platform-surface-2 px-5 pb-6 pt-3.5">
          <button
            type="button"
            onClick={skip}
            className="flex h-12 w-full items-center justify-center rounded-full border-2 border-platform-teal text-[14.5px] font-bold text-platform-teal"
          >
            {t("Ce l'ho già, salta questo passo")}
          </button>
          <p className="mt-1 text-center text-[12px] text-platform-text-tertiary">
            {t("Con VibeUp hai uno sconto sulla location")}
          </p>
        </div>
      ) : null}
    </div>
  );
}
