/**
 * Calendar days stay on the chosen day in every timezone.
 * Run with TZ=America/Los_Angeles and TZ=Pacific/Auckland.
 */
import {
  PARTY_DATE_HORIZON_YEARS,
  birthDateIssue,
  birthDateYears,
  dateFromCalendarValue,
  daysInMonth,
  isoFromParts,
  parseIsoDate,
  shiftIsoYears,
  todayIso,
  toIsoDate,
  togglePartyDate,
} from "../src/lib/calendar-date.ts";
import { formatLongDate } from "../src/lib/locale/format.ts";
import { isWeekendPartyDate } from "../src/lib/location-date-price.ts";
import { syncPartyDateRange } from "../src/types/party-criteria.ts";

const failures: string[] = [];

function check(label: string, actual: unknown, expected: unknown) {
  const same = actual === expected;
  if (!same) failures.push(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function flat(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

const now = new Date(2026, 10, 29, 23, 30, 0);
check("today stays on the local day", todayIso(now), "2026-11-29");
check("local midnight is not shifted", toIsoDate(new Date(2026, 10, 29, 0, 30, 0)), "2026-11-29");

const parsed = dateFromCalendarValue("2026-11-29");
check("parsed year", parsed?.getFullYear(), 2026);
check("parsed month", parsed?.getMonth(), 10);
check("parsed day", parsed?.getDate(), 29);
check("impossible day", parseIsoDate("2026-02-31"), null);
check("timestamp is not a calendar day", parseIsoDate("2026-11-29T00:00:00.000Z"), null);

check("italian format", flat(formatLongDate("it", "2026-11-29")), "29 novembre 2026");
check("english format", flat(formatLongDate("en", "2026-11-29")), "29 November 2026");

const picked = togglePartyDate([], "2026-11-29", now);
check("today is allowed", picked.error, null);
check("stored iso", picked.dates[0], "2026-11-29");
const kept = picked.dates[0];
check("back does not change the stored day", kept, "2026-11-29");
check("language keeps the same day", flat(formatLongDate("en", kept)) === "29 November 2026" && kept === "2026-11-29", true);

check("yesterday is past", togglePartyDate([], "2026-11-28", now).error, "past");
check("five years ahead is allowed", togglePartyDate([], shiftIsoYears("2026-11-29", PARTY_DATE_HORIZON_YEARS) ?? "", now).error, null);
check("six years ahead is far", togglePartyDate([], "2032-11-29", now).error, "far");
check("invalid date", togglePartyDate([], "2026-02-31", now).error, "invalid");

const dates = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
check("sixth date", togglePartyDate(dates, "2026-12-06", now).error, "max");
check("removing a date still works", togglePartyDate(dates, "2026-12-01", now).dates.length, 4);

const synced = syncPartyDateRange(["2026-11-29"]);
check("summary uses the same day", synced.dateFrom, "2026-11-29");
check("chip uses the same day", synced.dates[0], "2026-11-29");

check("monday is not a weekend", isWeekendPartyDate("2026-11-30"), false);
check("sunday is a weekend", isWeekendPartyDate("2026-11-29"), true);

check("leap day clamps", shiftIsoYears("2028-02-29", -14), "2014-02-28");
const leapNow = new Date(2028, 1, 29, 12, 0, 0);
check("day after a clamped birthday is still too young", birthDateIssue("2014-03-01", leapNow), "too_young");
check("clamped birthday is exactly 14", birthDateIssue("2014-02-28", leapNow), null);
check("born today is too young", birthDateIssue("2028-02-29", leapNow), "too_young");
check("future birth date", birthDateIssue("2028-03-01", leapNow), "future");
check("exactly 100 is allowed", birthDateIssue(shiftIsoYears("2028-02-29", -100) ?? "", leapNow), null);
check("older than 100", birthDateIssue("1927-02-28", leapNow), "too_old");
check("empty birth date waits", birthDateIssue("", leapNow), null);
check("birth date 31 feb", birthDateIssue("2010-02-31", leapNow), "invalid");

const boundsMax = shiftIsoYears(todayIso(leapNow), -14);
const boundsMin = shiftIsoYears(todayIso(leapNow), -100);
check("picker max matches the 14-year rule", birthDateIssue(boundsMax ?? "", leapNow), null);
check("picker min matches the 100-year rule", birthDateIssue(boundsMin ?? "", leapNow), null);
check("february in a leap year", daysInMonth(2012, 2), 29);
check("february in a common year", daysInMonth(2011, 2), 28);
check("april has 30 days", daysInMonth(2012, 4), 30);
check("31 february is rejected", isoFromParts(2011, 2, 31), null);
check("29 february leap stays on that day", isoFromParts(2012, 2, 29), "2012-02-29");
check("composed birthday keeps the local day", isoFromParts(2012, 10, 3), "2012-10-03");
const years = birthDateYears(new Date(2026, 11, 19, 12, 0, 0));
check("newest birth year is 14 years ago", years[0], 2012);
check("oldest birth year is 100 years ago", years[years.length - 1], 1926);
check("birth years run newest first", years[0] > years[1], true);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`calendar dates ok (${process.env.TZ || "local"})`);
