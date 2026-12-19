"use client";

import { useDemoLanguage } from "@/context/demo-language-context";
import { getCountdown, getEventDateTime } from "@/lib/event";
import type { UserEvent } from "@/types/event";
import { useEffect, useMemo, useState } from "react";

interface EventCountdownProps {
  event: UserEvent;
  /** Flat section style for embedding inside event cards */
  embedded?: boolean;
  /** Pause ticking when the host screen is not active */
  active?: boolean;
}

export function EventCountdown({
  event,
  embedded = false,
  active = true,
}: EventCountdownProps) {
  const { t } = useDemoLanguage();
  const target = useMemo(() => getEventDateTime(event), [event]);
  const [countdown, setCountdown] = useState(() => getCountdown(target));

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };
    const tick = () => {
      const next = getCountdown(target);
      setCountdown(next);
      // Stop the 1s timer once the event is over / invalid — important with many cards.
      if (next.isPast) stop();
    };
    const start = () => {
      tick();
      if (!interval && !getCountdown(target).isPast) {
        interval = setInterval(tick, 1000);
      }
    };

    const canRun =
      active &&
      typeof document !== "undefined" &&
      document.visibilityState === "visible";

    if (canRun) start();

    const onVisibility = () => {
      if (active && document.visibilityState === "visible") {
        if (!interval) start();
      } else {
        stop();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [target, active]);

  if (countdown.isPast) {
    return (
      <section
        className={
          embedded
            ? "event-postit-section min-w-0 overflow-hidden border-t px-3 text-center sm:px-4"
            : "rounded-2xl border border-primary-black/10 bg-primary-black/[0.03] p-5 text-center"
        }
      >
        <p
          className={
            embedded
              ? "text-sm font-bold text-[color:var(--postit-ink)]"
              : "text-sm font-medium text-white"
          }
        >
          {t("L'evento è passato")}
        </p>
        {!embedded && (
          <>
            <p className="mt-1 text-lg font-bold text-white">
              {event.title}
            </p>
            <p className="mt-2 text-xs text-brand-teal">
              {t("Puoi richiedere un rimborso per i servizi non soddisfacenti")}
            </p>
          </>
        )}
      </section>
    );
  }

  const units = [
    { value: countdown.days, label: t("Giorni") },
    { value: countdown.hours, label: t("Ore") },
    { value: countdown.minutes, label: t("Min") },
    { value: countdown.seconds, label: t("Sec") },
  ];

  return (
    <section
      className={
        embedded
          ? "event-postit-section min-w-0 overflow-hidden border-t px-3 sm:px-4"
          : "rounded-2xl border border-brand-teal/20 bg-gradient-to-br from-brand-teal/10 to-brand-pink/10 p-5"
      }
    >
      <p
        className={
          embedded
            ? "text-sm font-bold text-[color:var(--postit-ink)]"
            : "text-center text-xs font-semibold uppercase tracking-widest text-brand-teal"
        }
      >
        {embedded ? t("Manca all'evento") : t("Countdown all'evento")}
      </p>
      {embedded && (
        <p className="mt-0.5 text-xs font-semibold text-[color:var(--postit-ink-muted)]">
          {t("Aggiornato in tempo reale")}
        </p>
      )}

      <div
        className={
          embedded
            ? "mt-3 grid grid-cols-4 gap-1.5 sm:gap-2"
            : "mt-4 grid grid-cols-4 gap-1.5 sm:gap-2"
        }
      >
        {units.map((unit) => (
          <div
            key={unit.label}
            className={
              embedded
                ? "flex flex-col items-center rounded-xl bg-black py-2.5 sm:py-3"
                : "flex flex-col items-center rounded-xl bg-background py-2.5 sm:py-3"
            }
          >
            <span
              className={
                embedded
                  ? "text-xl font-bold tabular-nums text-white sm:text-2xl"
                  : "text-xl font-bold tabular-nums text-white sm:text-2xl"
              }
            >
              {String(unit.value).padStart(2, "0")}
            </span>
            <span
              className={
                embedded
                  ? "mt-0.5 text-[10px] font-semibold uppercase text-white/55"
                  : "mt-0.5 text-[10px] font-medium uppercase text-primary-black/50"
              }
            >
              {unit.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
