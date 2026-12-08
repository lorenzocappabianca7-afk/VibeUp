import { translate } from "@/lib/locale/translate";
import type { DemoLanguage } from "@/lib/demo/language";
import { mergeBudgetBandSpans } from "@/types/party-criteria";

function amount(value: number, locale: DemoLanguage) {
  const digits = Math.round(value).toString();
  const separator = locale === "en" ? "," : ".";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** One chip for the selected bands. Neighbours collapse; a gap stays as " · ". */
export function formatBudgetBandsLabel(ids: readonly string[], locale: DemoLanguage) {
  return mergeBudgetBandSpans(ids)
    .map((span) => {
      const maxLabel = span.max == null ? null : amount(span.max, locale);
      if (span.min <= 0 && maxLabel) {
        return translate(locale, "fino a {amount} €").replaceAll("{amount}", maxLabel);
      }
      if (span.min <= 0) return translate(locale, "tutte le fasce");
      if (maxLabel) return `${amount(span.min, locale)}–${maxLabel} €`;
      return translate(locale, "oltre {amount} €").replaceAll("{amount}", amount(span.min, locale));
    })
    .join(" · ");
}
