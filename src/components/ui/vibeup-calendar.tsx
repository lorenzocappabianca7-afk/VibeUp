"use client";

import { PARTY_DATE_HORIZON_YEARS, parseIsoDate, shiftIsoYears, todayIso } from "@/lib/calendar-date";
import { useDemoLanguage } from "@/context/demo-language-context";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

interface VibeUpCalendarProps {
  selectedStart?: string | null;
  selectedEnd?: string | null;
  /** Discrete selected dates (multi-select). When set, range highlighting is skipped. */
  selectedDates?: string[];
  maxSelected?: number;
  /** Inclusive first day that can be chosen. Birth dates pass this so past days stay available. */
  minDate?: string | null;
  /** Inclusive last day that can be chosen. Party dates default to five years ahead. */
  maxDate?: string | null;
  /** Dates that cannot be chosen, for example venue blocked days. */
  disabledDates?: string[];
  onSelectDate: (value: string) => void;
  className?: string;
}

const WEEKDAYS = {
  it: ["L", "M", "M", "G", "V", "S", "D"],
  en: ["M", "T", "W", "T", "F", "S", "S"],
} as const;

function startOfMonth(year: number, monthIndex: number): Date {
  return new Date(year, monthIndex, 1);
}

function monthFromIso(iso: string | null | undefined): Date {
  const parsed = iso ? parseIsoDate(iso) : null;
  if (!parsed) {
    const now = new Date();
    return startOfMonth(now.getFullYear(), now.getMonth());
  }
  return startOfMonth(parsed.year, parsed.month - 1);
}

function monthLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(date);
}

function monthKey(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}

function buildCalendarDays(month: Date) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const mondayOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  return [
    ...Array.from({ length: mondayOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => {
      const day = index + 1;
      const value = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      return { day, value };
    }),
  ];
}

export function VibeUpCalendar({
  selectedStart,
  selectedEnd,
  selectedDates,
  maxSelected,
  minDate,
  maxDate,
  disabledDates,
  onSelectDate,
  className,
}: VibeUpCalendarProps) {
  const { lang, t } = useDemoLanguage();
  const locale = lang === "en" ? "en-GB" : "it-IT";
  const weekdays = WEEKDAYS[lang];
  const isMulti = selectedDates !== undefined;
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const seed = isMulti ? selectedDates?.[0] : selectedStart;
    if (seed && parseIsoDate(seed)) return monthFromIso(seed);
    if (minDate && maxDate && parseIsoDate(maxDate)) return monthFromIso(maxDate);
    return monthFromIso(null);
  });
  const today = todayIso();
  const lower = minDate ? parseIsoDate(minDate)?.iso ?? null : null;
  const upper = maxDate
    ? parseIsoDate(maxDate)?.iso ?? null
    : lower
      ? null
      : shiftIsoYears(today, PARTY_DATE_HORIZON_YEARS);
  const floor = lower
    ? monthFromIso(lower)
    : startOfMonth(new Date().getFullYear(), new Date().getMonth());
  const ceiling = upper ? monthFromIso(upper) : null;
  const days = useMemo(() => buildCalendarDays(visibleMonth), [visibleMonth]);
  const selectedSet = useMemo(
    () => new Set(selectedDates ?? []),
    [selectedDates],
  );
  const canPrev = monthKey(visibleMonth) > monthKey(floor);
  const canNext = ceiling
    ? monthKey(visibleMonth) < monthKey(ceiling)
    : visibleMonth.getFullYear() < 9999 || visibleMonth.getMonth() < 11;

  function outOfRange(value: string) {
    if (lower && value < lower) return true;
    if (upper && value > upper) return true;
    if (!lower && value < today) return true;
    return false;
  }

  function moveMonth(delta: number) {
    setVisibleMonth((current) => {
      const next = startOfMonth(current.getFullYear(), current.getMonth() + delta);
      if (monthKey(next) < monthKey(floor)) return current;
      if (ceiling && monthKey(next) > monthKey(ceiling)) return current;
      if (next.getFullYear() > 9999) return current;
      return next;
    });
  }

  return (
    <div
      className={cn(
        "box-border w-full min-w-0 max-w-full overflow-hidden rounded-[1.35rem] border border-primary-black/10 bg-paper p-3 shadow-sm",
        className,
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="min-w-0 flex-1 truncate text-xs font-black capitalize text-ink-inverse">
          {monthLabel(visibleMonth, locale)}
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            disabled={!canPrev}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal-strong disabled:opacity-35"
            aria-label={t("Mese precedente")}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => moveMonth(1)}
            disabled={!canNext}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal-strong disabled:opacity-35"
            aria-label={t("Mese successivo")}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="mb-1.5 grid grid-cols-[repeat(7,minmax(0,1fr))] gap-0.5 text-center text-[11px] font-bold text-ink-inverse/45">
        {weekdays.map((day, index) => (
          <span key={`${day}-${index}`} className="min-w-0">
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-0.5">
        {days.map((day, index) => {
          if (!day) {
            return <span key={`empty-${index}`} className="min-w-0" aria-hidden />;
          }

          const { value } = day;
          const blocked =
            outOfRange(value) || Boolean(disabledDates?.includes(value));
          const isSelected = isMulti
            ? selectedSet.has(value)
            : selectedStart === value || selectedEnd === value;
          const isInRange =
            !isMulti &&
            Boolean(
              selectedStart &&
                selectedEnd &&
                value > selectedStart &&
                value < selectedEnd,
            );
          const atMax =
            isMulti &&
            maxSelected != null &&
            (selectedDates?.length ?? 0) >= maxSelected &&
            !isSelected;
          const unavailable = (blocked && !isSelected) || atMax;

          return (
            <button
              key={value}
              type="button"
              disabled={unavailable}
              onClick={() => {
                if (unavailable) return;
                onSelectDate(value);
              }}
              className={cn(
                "flex h-11 min-w-0 max-w-full items-center justify-center rounded-xl text-xs font-black tabular-nums transition-colors duration-150",
                !blocked && !isSelected && "text-ink-inverse",
                blocked && !isSelected && "cursor-not-allowed text-ink-inverse/25",
                atMax && "cursor-not-allowed opacity-40",
                isInRange && "bg-brand-teal/15 text-brand-teal-strong",
                isSelected && "bg-brand-teal text-ink-inverse",
              )}
            >
              {day.day}
            </button>
          );
        })}
      </div>
      {lower ? null : (
        <p className="mt-3 text-xs leading-relaxed text-primary-black/50">
          {t("Da oggi in poi, entro 5 anni. Le date già passate non si possono scegliere.")}
        </p>
      )}
    </div>
  );
}
