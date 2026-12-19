/** Calendar dates as `YYYY-MM-DD`, never as UTC instants. */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
  iso: string;
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** A real calendar day. `2026-02-31` is rejected, not rolled into March. */
export function parseIsoDate(value: string): CalendarDate | null {
  const match = ISO_DATE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return { year, month, day, iso: `${match[1]}-${match[2]}-${match[3]}` };
}

export function todayIso(now = new Date()): string {
  return toIsoDate(now);
}

/** Days in a month. February has 29 only in leap years. A missing year keeps 29 so 29 February can still be chosen. */
export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) return 31;
  if (month === 2 && (!Number.isInteger(year) || year < 1)) return 29;
  const safeYear = Number.isInteger(year) && year > 0 ? year : 2024;
  return new Date(safeYear, month, 0).getDate();
}

/** Build `YYYY-MM-DD` from local parts. Impossible days such as 31 February return null. */
export function isoFromParts(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const iso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return parseIsoDate(iso)?.iso ?? null;
}

/** Birth years from the most recent allowed year down to the oldest. Rule: 14 to 100 years ago. */
export function birthDateYears(now = new Date()): number[] {
  const today = todayIso(now);
  const newest = Number((shiftIsoYears(today, -14) ?? today).slice(0, 4));
  const oldest = Number((shiftIsoYears(today, -100) ?? today).slice(0, 4));
  const years: number[] = [];
  for (let year = newest; year >= oldest; year -= 1) years.push(year);
  return years;
}

/** Local noon-free date. Date-only strings stay on the day that was picked. */
export function dateFromCalendarValue(value: string | Date): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const trimmed = value.trim();
  if (ISO_DATE.test(trimmed)) {
    const parsed = parseIsoDate(trimmed);
    return parsed ? new Date(parsed.year, parsed.month - 1, parsed.day) : null;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Move a calendar day by whole years.
 * 29 February lands on 28 February when the target year has no 29 February,
 * so a 14th birthday is never treated as already reached a day early.
 */
export function shiftIsoYears(iso: string, years: number): string | null {
  const parsed = parseIsoDate(iso);
  if (!parsed) return null;
  const year = parsed.year + years;
  const monthIndex = parsed.month - 1;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.min(parsed.day, lastDay);
  return toIsoDate(new Date(year, monthIndex, day));
}

/** Party dates further ahead than this are rejected with a clear message. */
export const PARTY_DATE_HORIZON_YEARS = 5;

export type PartyDateError = "invalid" | "past" | "max" | "far";

/**
 * Toggle one party date. Today is allowed. Yesterday is not.
 * Removing a date always works, including one that has since become past.
 */
export function togglePartyDate(
  dates: readonly string[],
  value: string,
  now = new Date(),
  max = 5,
): { dates: string[]; error: PartyDateError | null } {
  const current = dates.filter((item) => parseIsoDate(item));
  if (current.includes(value)) {
    return { dates: current.filter((item) => item !== value), error: null };
  }
  const parsed = parseIsoDate(value);
  if (!parsed) return { dates: current, error: "invalid" };
  const today = todayIso(now);
  if (parsed.iso < today) return { dates: current, error: "past" };
  const horizon = shiftIsoYears(today, PARTY_DATE_HORIZON_YEARS);
  if (horizon && parsed.iso > horizon) return { dates: current, error: "far" };
  if (current.length >= max) return { dates: current, error: "max" };
  return { dates: [...current, parsed.iso], error: null };
}

export type BirthDateIssue = "invalid" | "future" | "too_young" | "too_old";

/** Empty is not an error yet. A real date must be at least 14 and at most 100 years ago. */
export function birthDateIssue(value: string, now = new Date()): BirthDateIssue | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const born = parseIsoDate(trimmed);
  if (!born) return "invalid";
  const today = todayIso(now);
  if (born.iso > today) return "future";
  const oldest = shiftIsoYears(today, -100);
  if (oldest && born.iso < oldest) return "too_old";
  const fourteenth = shiftIsoYears(today, -14);
  if (fourteenth && born.iso > fourteenth) return "too_young";
  return null;
}
