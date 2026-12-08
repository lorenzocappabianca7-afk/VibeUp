import { birthDateIssue, parseIsoDate } from "@/lib/calendar-date";

/** Shared waitlist field rules. Safe to import from client and server. */

export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const VIBEUP_CODE_RE = /^VU-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/;
export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const E164_RE = /^\+[1-9]\d{7,14}$/;
const NAME_RE = /^[\p{L}][\p{L}'’ \-]{0,39}$/u;

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

/** Gmail and Googlemail aliases of the same inbox. Other domains stay trimmed and lowercase. */
export function canonicalContestEmail(value: string) {
  const normalized = normalizeEmail(value);
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return normalized;
  let local = normalized.slice(0, at);
  let domain = normalized.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") {
    const plus = local.indexOf("+");
    if (plus >= 0) local = local.slice(0, plus);
    local = local.replaceAll(".", "");
  }
  return `${local}@${domain}`;
}

export function normalizeCode(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function isVibeUpCode(value: string) {
  return VIBEUP_CODE_RE.test(normalizeCode(value));
}

export function joinPhone(prefix: string, national: string) {
  const digits = prefix.replace(/[^\d]/g, "");
  let rest = national.replace(/[^\d]/g, "");
  if (digits && rest.startsWith(digits)) rest = rest.slice(digits.length);
  if (digits === "39" && rest.startsWith("0")) rest = rest.slice(1);
  if (!digits || !rest) return "";
  return `+${digits}${rest}`;
}

export function isPersonName(value: string) {
  const name = value.trim();
  return name.length > 0 && name.length <= 40 && NAME_RE.test(name);
}

export function isEmailAddress(value: string) {
  const email = normalizeEmail(value);
  return email.length <= 120 && EMAIL_RE.test(email);
}

export function isE164(value: string) {
  return E164_RE.test(value);
}

export function ageFromBirthYear(year: number, now = new Date()) {
  return now.getFullYear() - year;
}

export function isAtLeast14(year: number, now = new Date()) {
  return Number.isInteger(year) && ageFromBirthYear(year, now) >= 14;
}

export { birthDateIssue } from "@/lib/calendar-date";
export type { BirthDateIssue } from "@/lib/calendar-date";

/** A real calendar date, not in the future, and not more than 100 years ago. */
export function parseBirthDate(value: string, now = new Date()) {
  const issue = birthDateIssue(value, now);
  if (issue === "invalid" || issue === "future" || issue === "too_old") return null;
  const born = parseIsoDate(value);
  if (!born) return null;
  return { year: born.year, month: born.month, day: born.day, iso: born.iso };
}

/** True when the person has already had their 14th birthday on this exact date. */
export function isAtLeast14OnDate(value: string, now = new Date()) {
  return value.trim().length > 0 && birthDateIssue(value, now) === null;
}

export function birthYearChoices(now = new Date()) {
  const end = now.getFullYear() - 10;
  const start = now.getFullYear() - 40;
  const years: number[] = [];
  for (let year = end; year >= start; year -= 1) years.push(year);
  return years;
}

export function isHighSchool(value: string) {
  const school = value.trim();
  return school.length >= 2 && school.length <= 80;
}

export function cleanVenue(value: string) {
  return value.trim().slice(0, 80);
}

const DREAM_VENUE_LINK = /(?:https?:\/\/|www\.)/i;

/** A typed venue name: 2–60 characters, with links rejected. Empty when it cannot be saved. */
export function cleanDreamVenue(value: string) {
  const venue = value.trim().replace(/\s+/g, " ");
  if (venue.length < 2 || venue.length > 60) return "";
  if (DREAM_VENUE_LINK.test(venue)) return "";
  return venue;
}

export function shareUrl(code: string) {
  return `https://vibeupevents.com/?ref=${normalizeCode(code)}`;
}

export function fillShareMessage(template: string, code: string) {
  const normalized = normalizeCode(code);
  return template.replaceAll("CODICE", normalized).replaceAll("LINK", shareUrl(normalized));
}
