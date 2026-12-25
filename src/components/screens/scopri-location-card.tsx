"use client";

import { SoftNavLink } from "@/components/navigation/soft-nav-link";
import { SafeImage } from "@/components/ui/safe-image";
import { useDemoLanguage } from "@/context/demo-language-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { includedPartyServices, partyServiceLabel } from "@/lib/included-party-services";
import { formatEuro } from "@/lib/locale/format";
import { estimateLocationFilteredCostRange } from "@/lib/location-preview-price";
import { scopriLocationBadgeParts } from "@/lib/scopri-location-label";
import { cn } from "@/lib/utils";
import type { Location } from "@/types/location";
import { GitCompareArrows, Heart } from "lucide-react";
import { memo } from "react";

interface ScopriLocationCardProps {
  location: Location;
  href: string;
  isFavorite: boolean;
  isCompareSelected: boolean;
  showCompare?: boolean;
  priority?: boolean;
  layout?: "carousel" | "list";
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  preview?: boolean;
}

export const ScopriLocationCard = memo(function ScopriLocationCard({
  location,
  href,
  isFavorite,
  isCompareSelected,
  showCompare = false,
  priority = false,
  layout = "list",
  onToggleFavorite,
  onToggleCompare,
  preview = false,
}: ScopriLocationCardProps) {
  const { lang, t } = useDemoLanguage();
  const { criteria, hasAppliedCriteria } = usePartyCriteria();
  const badge = scopriLocationBadgeParts(location);
  const badgeText = [
    badge.outdoor ? t(badge.outdoor) : "",
    badge.until
      ? t("fino alle {time}").replaceAll("{time}", badge.until)
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const cost = estimateLocationFilteredCostRange(
    location,
    hasAppliedCriteria ? criteria : null,
  );
  const personPrice =
    location.priceModel === "person" && location.personPrice != null;
  const priceLabel = personPrice
    ? t("da {price} a persona").replaceAll(
        "{price}",
        formatEuro(lang, location.personPrice ?? cost.min),
      )
    : t("da {price}").replaceAll("{price}", formatEuro(lang, cost.min));
  const place = location.zoneLabel || location.city;
  const capacity =
    location.capacity > 0
      ? t("fino a {n} ospiti").replaceAll("{n}", String(location.capacity))
      : "";
  const included = new Set(
    hasAppliedCriteria
      ? includedPartyServices(location, criteria.partyServices)
      : [],
  );
  const wanted = hasAppliedCriteria ? criteria.partyServices : [];
  const includedWanted = wanted.filter((id) => included.has(id));
  const missingWanted = wanted.filter((id) => !included.has(id));

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col gap-2.5",
        layout === "carousel" ? "w-[272px] max-w-full shrink-0 lg:w-full" : "w-full",
      )}
    >
      <div className="relative h-[136px] overflow-hidden rounded-[20px] bg-platform-border lg:h-[180px]">
        <SoftNavLink href={href} className="absolute inset-0 block">
          <SafeImage
            src={location.imageUrl}
            alt={location.name}
            fill
            className="object-cover"
            sizes={layout === "carousel" ? "272px" : "(max-width: 768px) 100vw, 360px"}
            priority={priority}
          />
        </SoftNavLink>
        {preview ? (
          <span className="absolute inset-x-0 bottom-0 bg-platform-pink px-2 py-1.5 text-center text-[11px] font-extrabold leading-tight text-platform-bg">
            Anteprima – visibile solo a te
          </span>
        ) : badgeText ? (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-[rgba(15,17,21,.75)] px-2.5 py-1 text-[12px] font-semibold text-platform-teal">
            {badgeText}
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => onToggleFavorite(location.id)}
          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-[rgba(15,17,21,.7)] text-platform-text"
          aria-label={
            isFavorite
              ? t("Rimuovi {name} dai preferiti").replaceAll("{name}", location.name)
              : t("Aggiungi {name} ai preferiti").replaceAll("{name}", location.name)
          }
        >
          <Heart
            className="h-[17px] w-[17px]"
            fill={isFavorite ? "currentColor" : "none"}
            aria-hidden
          />
        </button>
      </div>
      <div className="flex min-w-0 items-start justify-between gap-2.5 overflow-hidden">
        <SoftNavLink href={href} className="min-w-0 flex-1 overflow-hidden">
          <h3 className="truncate font-[family-name:var(--font-brand)] text-[16px] font-extrabold text-platform-text">
            {location.name}
          </h3>
          <p className="mt-0.5 truncate text-[13px] text-platform-text-secondary">
            {[place, capacity].filter(Boolean).join(" · ")}
          </p>
        </SoftNavLink>
        <div className="max-w-[46%] shrink-0 text-right">
          <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold text-platform-text">
            {priceLabel}
          </p>
          <p className="text-[12px] text-platform-text-tertiary">{t("sala e drink")}</p>
        </div>
      </div>
      {wanted.length > 0 ? (
        <div className="space-y-2">
          {includedWanted.length > 0 ? (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-platform-text-secondary">
                {t("GIÀ NEL PREZZO")}
              </p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {includedWanted.map((id) => (
                  <li
                    key={id}
                    className="rounded-full bg-platform-teal-muted px-2 py-0.5 text-[11px] font-semibold text-platform-teal"
                  >
                    ✓ {partyServiceLabel(id, lang)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {missingWanted.length > 0 ? (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-platform-text-secondary">
                {t("A PARTE, CON VIBEUP")}
              </p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {missingWanted.map((id) => (
                  <li
                    key={id}
                    className="rounded-full bg-platform-pink-muted px-2 py-0.5 text-[11px] font-semibold text-platform-pink"
                  >
                    + {partyServiceLabel(id, lang)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
      {showCompare ? (
        <button
          type="button"
          onClick={() => onToggleCompare(location.id)}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-full border text-[13px] font-semibold",
            isCompareSelected
              ? "border-platform-teal bg-platform-teal-muted text-platform-teal"
              : "border-platform-border text-platform-text-secondary",
          )}
        >
          <GitCompareArrows className="h-4 w-4" aria-hidden />
          {isCompareSelected ? t("Nel confronto") : t("Confronta")}
        </button>
      ) : null}
    </article>
  );
});
