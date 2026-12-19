"use client";

import { useDemoLanguage } from "@/context/demo-language-context";

/** Explains that the listed price is the venue, and extra services are booked apart. */
export function DemoPriceIncludesNote() {
  const { t } = useDemoLanguage();
  const template = t(
    "Il prezzo è quello della {venue} (sala e drink). I servizi con {check} sono già compresi; gli altri li aggiungi {extra}.",
  );
  const parts = template.split(/(\{venue\}|\{check\}|\{extra\})/g);

  return (
    <p className="rounded-[14px] border border-[#2A2C33] bg-[#1A1C21] px-3 py-2.5 text-[12px] leading-snug text-[#C8CAD0] min-[360px]:text-[13px]">
      {parts.map((part, index) => {
        if (part === "{venue}") {
          return (
            <strong key={index} className="font-bold text-white">
              {t("location")}
            </strong>
          );
        }
        if (part === "{check}") {
          return (
            <span key={index} className="font-bold text-[#3ECFCF]">
              ✓
            </span>
          );
        }
        if (part === "{extra}") {
          return (
            <strong key={index} className="font-bold text-white">
              {t("a parte con VibeUp")}
            </strong>
          );
        }
        return <span key={index}>{part}</span>;
      })}
    </p>
  );
}

/** Title and the filters the guest just chose, shown above the location list. */
export function ExploreResultHeading({
  count,
  chips,
  onEdit,
}: {
  count: number;
  chips: string[];
  onEdit?: () => void;
}) {
  const { t } = useDemoLanguage();
  const title =
    count === 1
      ? t("1 location per te")
      : t("{count} location per te").replaceAll("{count}", String(count));

  return (
    <div>
      <p className="text-xl font-bold tracking-tight text-primary-black">
        {title}
      </p>
      {chips.length > 0 || onEdit ? (
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
          {chips.length > 0 ? (
            <ul className="flex min-w-0 flex-wrap gap-2">
              {chips.map((chip) => (
                <li
                  key={chip}
                  className="max-w-full whitespace-normal break-words rounded-full bg-surface px-3 py-1 text-xs font-semibold leading-snug text-primary-black/70"
                >
                  {chip}
                </li>
              ))}
            </ul>
          ) : null}
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="shrink-0 text-sm font-bold text-brand-teal"
            >
              {t("Modifica")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
