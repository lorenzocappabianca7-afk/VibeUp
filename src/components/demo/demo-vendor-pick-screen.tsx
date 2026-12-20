"use client";

import { useAppState } from "@/context/app-state-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { demoFallbackEventDate } from "@/lib/demo/book";
import { DEMO_PRIMARY_BUTTON, DEMO_SECONDARY_BUTTON } from "@/lib/demo/buttons";
import { isDemoEventId } from "@/lib/demo/mode";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import {
  demoVendorChosenOutcome,
  demoVendorHref,
  demoVendorSkipOutcome,
  nextDemoVendorKind,
  recordDemoVendorOutcome,
  recordIncludedDemoVendors,
  startDemoVendorFlow,
} from "@/lib/demo/vendor-picks";
import {
  demoVendorProfilesFor,
  type DemoVendorKind,
  type DemoVendorProfile,
} from "@/lib/demo/vendor-profiles";
import { formatEuro, formatLongDate } from "@/lib/locale/format";
import { APP_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { createPortal } from "react-dom";

export function DemoVendorPickScreen({ kind }: { kind: DemoVendorKind }) {
  const { lang, t } = useDemoLanguage();
  const router = useRouter();
  const { isDemoMode, session, bookingConfirmed, bookedLocation, selectedLocations } =
    useDemoMode();
  const { markDemoBookingConfirmed } = useDemoMode();
  const { criteria } = usePartyCriteria();
  const { events, managedListings, addServiceToEvent } = useAppState();
  const [openId, setOpenId] = useState<string | null>(null);
  const [sentName, setSentName] = useState("");
  const location = bookedLocation ?? selectedLocations.at(-1) ?? null;
  const profiles = demoVendorProfilesFor(kind);
  const partyDate =
    criteria.dates[0] ?? criteria.dateFrom ?? demoFallbackEventDate();
  const dateLabel = formatLongDate(lang, partyDate);
  const wanted = criteria.partyServices.includes(kind);
  const openProfile = profiles.find((profile) => profile.id === openId) ?? null;

  useEffect(() => {
    router.prefetch("/demo/photographer");
    router.prefetch("/demo?tab=events");
    void import("@/components/screens/my-events-screen");
  }, [router]);

  useEffect(() => {
    if (!isDemoMode || !session || session.completed) {
      router.replace("/demo");
      return;
    }
    if (bookingConfirmed) {
      router.replace("/demo?tab=events");
      return;
    }
    if (!location) {
      router.replace("/demo?tab=explore");
      return;
    }
    startDemoVendorFlow(session.id);
    recordIncludedDemoVendors(session.id, location, managedListings);
    const next = nextDemoVendorKind(session.id, location, managedListings);
    if (next !== kind) {
      router.replace(next ? demoVendorHref(next) : "/demo?tab=events");
      return;
    }
    scrollDemoPageToTop();
    if (kind === "dj") router.prefetch("/demo/photographer");
    router.prefetch("/demo?tab=events");
  }, [
    bookingConfirmed,
    isDemoMode,
    kind,
    location,
    managedListings,
    router,
    session,
  ]);

  const title =
    kind === "dj" ? t("Scegli il tuo DJ") : t("Scegli il tuo fotografo");
  const skipLabel = wanted
    ? t("Lo prendi al di fuori di VibeUp? Salta questo passaggio →")
    : t("Non ti interessa? Vai avanti →");

  async function finishFlow() {
    const next = session
      ? nextDemoVendorKind(session.id, location, managedListings)
      : null;
    if (next) {
      scrollDemoPageToTop();
      router.prefetch(demoVendorHref(next));
      router.push(demoVendorHref(next));
      return;
    }
    router.prefetch("/demo?tab=events");
    try {
      await markDemoBookingConfirmed();
    } catch {
      // Eventi still needs the flag when the table write fails.
    }
    scrollDemoPageToTop();
    router.push("/demo?tab=events");
  }

  function addChosenToEvent(profile: DemoVendorProfile) {
    const event = events.find((item) => isDemoEventId(item.id));
    if (!event) return;
    addServiceToEvent(event.id, {
      id: `${event.id}-${profile.kind}`,
      category: profile.kind,
      name: profile.kind === "dj" ? "DJ" : "Fotografo",
      providerName: profile.name,
      status: "confirmed",
      amountPaid: profile.price,
    });
  }

  function choose(profile: DemoVendorProfile) {
    if (!session) return;
    recordDemoVendorOutcome(session.id, kind, demoVendorChosenOutcome(profile));
    addChosenToEvent(profile);
    setOpenId(null);
    setSentName(profile.name);
    window.setTimeout(() => {
      void finishFlow();
    }, 1400);
  }

  function skip() {
    if (!session) return;
    recordDemoVendorOutcome(session.id, kind, demoVendorSkipOutcome(wanted));
    void finishFlow();
  }

  const expected =
    session && location && !bookingConfirmed
      ? nextDemoVendorKind(session.id, location, managedListings)
      : null;
  if (!isDemoMode || !session || !location || (!bookingConfirmed && expected !== kind)) {
    return <div className="bg-[#0F1115]" aria-hidden />;
  }

  return (
    <div
      className={cn(APP_SHELL_WIDTH_CLASS, "vu-demo-screen-in mx-auto min-w-0 px-4 pt-4")}
      style={{
        paddingBottom: "1rem",
      }}
    >
      <h1 className="font-[family-name:var(--font-brand)] text-[1.65rem] font-extrabold leading-tight text-primary-black">
        {title}
      </h1>
      <p className="mt-1 text-sm text-primary-black/60">
        {t("Disponibili il {date}").replaceAll("{date}", dateLabel)}
      </p>
      <p className="mt-3 text-[11px] font-medium text-[#A1A3AB]">
        {t("Profili di esempio")}
      </p>
      <ul className="mt-3 space-y-3">
        {profiles.map((profile) => (
          <li key={profile.id}>
            <button
              type="button"
              onClick={() => setOpenId(profile.id)}
              className="flex w-full min-w-0 items-start gap-3 rounded-2xl border border-white/10 bg-surface px-3 py-3 text-left"
            >
              <VendorAvatar profile={profile} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-[family-name:var(--font-brand)] text-[17px] font-extrabold text-primary-black">
                  {profile.name}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-primary-black/70">
                  <Star className="h-3.5 w-3.5 fill-[#F091B2] text-[#F091B2]" aria-hidden />
                  {profile.rating.toFixed(1).replace(".", lang === "en" ? "." : ",")} ★
                  <span className="font-medium text-primary-black/45">
                    {t("{count} recensioni").replaceAll(
                      "{count}",
                      String(profile.reviewCount),
                    )}
                  </span>
                </span>
                <span className="mt-1 block text-[13px] text-primary-black/60">
                  {profile.styles[lang]}
                </span>
                <span className="mt-1 block text-sm font-bold text-primary-black">
                  {formatEuro(lang, profile.price)}{" "}
                  <span className="font-medium text-primary-black/50">
                    {t("a serata")}
                  </span>
                </span>
                <span className="mt-1.5 inline-flex max-w-full rounded-full bg-brand-teal/15 px-2 py-0.5 text-[11px] font-bold text-brand-teal">
                  {t("✓ Disponibile il {date}").replaceAll("{date}", dateLabel)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {typeof document !== "undefined"
        ? createPortal(
            <div
              className={cn(
                "fixed inset-x-0 z-[54] mx-auto w-full px-3",
                APP_SHELL_WIDTH_CLASS,
              )}
              style={{
                bottom: "calc(5.15rem + env(safe-area-inset-bottom, 0px))",
              }}
            >
              <button
                type="button"
                onClick={skip}
                className={`${DEMO_SECONDARY_BUTTON} min-h-[46px] w-full whitespace-normal px-3 py-2 text-center text-[13px] leading-tight`}
              >
                {skipLabel}
              </button>
            </div>,
            document.body,
          )
        : null}

      {openProfile ? (
        <VendorProfileSheet
          profile={openProfile}
          kind={kind}
          onClose={() => setOpenId(null)}
          onChoose={() => choose(openProfile)}
        />
      ) : null}

      {sentName && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/50 px-6">
              <p className="max-w-sm rounded-2xl bg-[#1A1C21] px-4 py-4 text-center text-sm font-semibold leading-snug text-[#F5F5F7]">
                {t(
                  "Richiesta di prova inviata a {name}. In questa demo non riceve nulla.",
                ).replaceAll("{name}", sentName)}
              </p>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function VendorAvatar({
  profile,
  size = "md",
}: {
  profile: DemoVendorProfile;
  size?: "md" | "lg";
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-[family-name:var(--font-brand)] font-extrabold text-[#0F1115]",
        size === "lg" ? "h-16 w-16 text-xl" : "h-12 w-12 text-sm",
      )}
      style={{ background: profile.gradient }}
      aria-hidden
    >
      {profile.initials}
    </span>
  );
}

function VendorProfileSheet({
  profile,
  kind,
  onClose,
  onChoose,
}: {
  profile: DemoVendorProfile;
  kind: DemoVendorKind;
  onClose: () => void;
  onChoose: () => void;
}) {
  const { lang, t } = useDemoLanguage();
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center" data-overlay-open="true">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={t("Chiudi")}
        onClick={onClose}
      />
      <div
        className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto overflow-x-hidden rounded-t-3xl border-t border-[#2A2C33] bg-[#1A1C21] px-5 pt-2.5 text-[#F5F5F7]"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-vendor-title"
      >
        <div className="mx-auto mb-4 h-[5px] w-9 rounded-full bg-[#3A3C44]" />
        <div className="flex min-w-0 items-start gap-3">
          <VendorAvatar profile={profile} size="lg" />
          <div className="min-w-0">
            <h2
              id="demo-vendor-title"
              className="font-[family-name:var(--font-brand)] text-xl font-extrabold"
            >
              {profile.name}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-semibold">
              <Star className="h-4 w-4 fill-[#F091B2] text-[#F091B2]" aria-hidden />
              {profile.rating.toFixed(1).replace(".", lang === "en" ? "." : ",")} ★
              <span className="font-medium text-[#A1A3AB]">
                {t("{count} recensioni").replaceAll(
                  "{count}",
                  String(profile.reviewCount),
                )}
              </span>
            </p>
          </div>
        </div>
        <ul className="mt-4 space-y-2">
          {profile.reviews.map((review) => (
            <li
              key={review.author}
              className="rounded-2xl bg-white/5 px-3 py-2.5"
            >
              <p className="text-xs font-bold text-[#F5F5F7]">{review.author}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-[#A1A3AB]">
                {review.text[lang]}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-base font-extrabold">
          {formatEuro(lang, profile.price)}{" "}
          <span className="text-sm font-medium text-[#A1A3AB]">{t("a serata")}</span>
        </p>
        <p className="mt-2 text-sm text-[#A1A3AB]">{profile.instagram}</p>
        <p className="mt-1 text-sm text-[#A1A3AB]">{profile.phoneMasked}</p>
        <button
          type="button"
          onClick={onChoose}
          className={`${DEMO_PRIMARY_BUTTON} mt-5 min-h-[50px] w-full px-3 py-2 text-center text-[17px] leading-tight`}
        >
          {kind === "dj" ? t("Scegli questo DJ") : t("Scegli questo fotografo")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
