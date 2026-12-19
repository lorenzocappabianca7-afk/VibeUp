"use client";

import { useLocale } from "@/context/locale-context";
import { cn } from "@/lib/utils";
import { BadgePercent, Megaphone } from "lucide-react";
import { memo } from "react";

interface DiscountInviteBannerProps {
  categoryLabel?: string;
  contact: string;
  sent: boolean;
  onContactChange: (value: string) => void;
  onSubmit: () => void;
  className?: string;
  /** Solid black panel (My Events popover) vs default pink gradient. */
  variant?: "gradient" | "solid";
}

export const DiscountInviteBanner = memo(function DiscountInviteBanner({
  categoryLabel = "servizio",
  contact,
  sent,
  onContactChange,
  onSubmit,
  className,
  variant = "gradient",
}: DiscountInviteBannerProps) {
  const { t } = useLocale();
  const contactTarget =
    categoryLabel === "DJ" || categoryLabel === "fotografo"
      ? t("il DJ o fotografo")
      : categoryLabel === "servizio di decorazioni"
        ? t("chi si occupa delle decorazioni")
        : t("il fornitore");

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[2rem] border-2 border-brand-pink p-4",
        variant === "solid"
          ? "bg-black shadow-none"
          : "bg-gradient-to-br from-brand-pink/30 via-brand-pink/12 to-brand-teal/18 shadow-[0_18px_45px_-28px_rgba(236,72,153,0.65)]",
        className,
      )}
    >
      {variant === "gradient" && (
        <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-brand-pink/25 blur-2xl" />
      )}
      <div className="relative">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/12 text-primary-black shadow-sm ring-1 ring-white/10">
            <Megaphone className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-brand-pink">
              <BadgePercent className="h-3.5 w-3.5" aria-hidden />
              {t("Sconto location")}
            </span>
            <h3 className="mt-1.5 text-lg font-black leading-tight text-primary-black sm:text-xl">
              {categoryLabel === "servizio"
                ? t("Non trovi il tuo servizio (es. DJ, fotografo, pasticceria ecc.)? Invitalo da VibeUp")
                : t("Non trovi il tuo {category}? Invitalo da VibeUp").replaceAll(
                    "{category}",
                    categoryLabel,
                  )}
            </h3>
            <p className="mt-1.5 text-sm font-medium leading-snug text-primary-black/60">
              {t("Inserisci un contatto Instagram, TikTok o numero di telefono e noi contatteremo {target}. Quando entrerà in VibeUp otterrai uno sconto sul primo evento che organizzi.").replaceAll("{target}", contactTarget)}
            </p>
          </div>
        </div>
      </div>
      <div className="relative mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={contact}
          onChange={(event) => onContactChange(event.target.value)}
          placeholder={t("@profilo, link social o numero")}
          className="min-w-0 flex-1 rounded-2xl border-2 border-background bg-background px-4 py-2.5 text-sm font-semibold text-primary-black shadow-sm outline-none focus:border-brand-pink focus:ring-4 focus:ring-brand-pink/20"
        />
        <button
          type="button"
          onClick={onSubmit}
          disabled={!contact.trim()}
          className="rounded-2xl bg-paper px-5 py-2.5 text-sm font-black text-ink-inverse shadow-sm transition-opacity hover:bg-paper-deep disabled:opacity-45"
        >
          {t("Invita e sblocca sconto")}
        </button>
      </div>
      {sent && (
        <p className="relative mt-3 rounded-2xl bg-background px-4 py-2.5 text-sm font-black text-brand-teal shadow-sm">
          {t("Richiesta preparata: il servizio riceverà l'invito a entrare in VibeUp per questo evento.")}
        </p>
      )}
    </div>
  );
});
