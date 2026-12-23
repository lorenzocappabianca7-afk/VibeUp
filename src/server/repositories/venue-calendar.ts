import { randomBytes } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSiteUrl } from "@/lib/site";
import type { AvailabilityEventPayload } from "@/types/availability-request";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface VenueBlockedDate {
  date: string;
  reason: string | null;
}

export interface VenueCalendarFeed {
  listingId: string;
  token: string;
  copiedAt: string | null;
  url: string;
}

function newFeedToken() {
  return randomBytes(32).toString("base64url");
}

export function calendarFeedUrl(token: string) {
  return `${getSiteUrl()}/api/calendar/ics/${encodeURIComponent(token)}`;
}

async function ownedListingIds(userId: string): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listings")
    .select("id")
    .eq("owner_id", userId);
  return (data ?? []).map((row) => row.id as string);
}

export async function listingOwnedBy(
  userId: string,
  listingId: string,
): Promise<boolean> {
  if (!isSupabaseConfigured() || !listingId) return false;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listings")
    .select("id")
    .eq("id", listingId)
    .eq("owner_id", userId)
    .maybeSingle();
  return Boolean(data?.id);
}

export async function listBlockedDatesForListing(
  listingId: string,
): Promise<VenueBlockedDate[]> {
  if (!isSupabaseConfigured() || !listingId) return [];
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("listing_blocked_dates")
    .select("blocked_on, reason")
    .eq("listing_id", listingId)
    .order("blocked_on", { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({
    date: String(row.blocked_on),
    reason: typeof row.reason === "string" && row.reason.trim() ? row.reason : null,
  }));
}

export async function listBlockedDatesForOwner(
  userId: string,
): Promise<Array<VenueBlockedDate & { listingId: string }>> {
  const listingIds = await ownedListingIds(userId);
  if (listingIds.length === 0) return [];
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("listing_blocked_dates")
    .select("listing_id, blocked_on, reason")
    .in("listing_id", listingIds)
    .order("blocked_on", { ascending: true });
  if (error || !data) return [];
  return data.map((row) => ({
    listingId: row.listing_id as string,
    date: String(row.blocked_on),
    reason: typeof row.reason === "string" && row.reason.trim() ? row.reason : null,
  }));
}

export async function isListingDateBlocked(
  listingId: string,
  date: string,
): Promise<boolean> {
  if (!ISO_DATE.test(date) || !listingId) return false;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listing_blocked_dates")
    .select("id")
    .eq("listing_id", listingId)
    .eq("blocked_on", date)
    .maybeSingle();
  return Boolean(data?.id);
}

export async function blockListingDates(params: {
  userId: string;
  listingId: string;
  dates: string[];
  reason?: string | null;
}): Promise<{ ok: true; blocked: VenueBlockedDate[] } | { ok: false; error: string }> {
  if (!(await listingOwnedBy(params.userId, params.listingId))) {
    return { ok: false, error: "Locale non trovato." };
  }
  const dates = [...new Set(params.dates.filter((date) => ISO_DATE.test(date)))];
  if (dates.length === 0) {
    return { ok: false, error: "Scegli almeno una data." };
  }
  const reason =
    typeof params.reason === "string" && params.reason.trim()
      ? params.reason.trim().slice(0, 200)
      : null;
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("listing_blocked_dates").upsert(
    dates.map((date) => ({
      listing_id: params.listingId,
      blocked_on: date,
      reason,
    })),
    { onConflict: "listing_id,blocked_on" },
  );
  if (error) return { ok: false, error: "Blocco date non riuscito." };
  return { ok: true, blocked: await listBlockedDatesForListing(params.listingId) };
}

export async function unblockListingDates(params: {
  userId: string;
  listingId: string;
  dates: string[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await listingOwnedBy(params.userId, params.listingId))) {
    return { ok: false, error: "Locale non trovato." };
  }
  const dates = params.dates.filter((date) => ISO_DATE.test(date));
  if (dates.length === 0) return { ok: true };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("listing_blocked_dates")
    .delete()
    .eq("listing_id", params.listingId)
    .in("blocked_on", dates);
  if (error) return { ok: false, error: "Sblocco data non riuscito." };
  return { ok: true };
}

export async function getOrCreateCalendarFeed(
  userId: string,
  listingId: string,
): Promise<VenueCalendarFeed | null> {
  if (!(await listingOwnedBy(userId, listingId))) return null;
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("listing_calendar_feeds")
    .select("listing_id, token, copied_at")
    .eq("listing_id", listingId)
    .maybeSingle();
  if (existing?.token) {
    return {
      listingId,
      token: existing.token as string,
      copiedAt: (existing.copied_at as string | null) ?? null,
      url: calendarFeedUrl(existing.token as string),
    };
  }
  const token = newFeedToken();
  const { data, error } = await supabase
    .from("listing_calendar_feeds")
    .insert({ listing_id: listingId, token })
    .select("listing_id, token, copied_at")
    .single();
  if (error || !data) return null;
  return {
    listingId,
    token: data.token as string,
    copiedAt: (data.copied_at as string | null) ?? null,
    url: calendarFeedUrl(data.token as string),
  };
}

export async function rotateCalendarFeed(
  userId: string,
  listingId: string,
): Promise<VenueCalendarFeed | null> {
  if (!(await listingOwnedBy(userId, listingId))) return null;
  const supabase = getSupabaseAdmin();
  const token = newFeedToken();
  const { data, error } = await supabase
    .from("listing_calendar_feeds")
    .upsert(
      {
        listing_id: listingId,
        token,
        copied_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "listing_id" },
    )
    .select("listing_id, token, copied_at")
    .single();
  if (error || !data) return null;
  return {
    listingId,
    token: data.token as string,
    copiedAt: null,
    url: calendarFeedUrl(data.token as string),
  };
}

export async function markCalendarFeedCopied(
  userId: string,
  listingId: string,
): Promise<VenueCalendarFeed | null> {
  const feed = await getOrCreateCalendarFeed(userId, listingId);
  if (!feed) return null;
  const supabase = getSupabaseAdmin();
  const copiedAt = new Date().toISOString();
  await supabase
    .from("listing_calendar_feeds")
    .update({ copied_at: copiedAt, updated_at: copiedAt })
    .eq("listing_id", listingId);
  return { ...feed, copiedAt };
}

export async function findFeedByToken(token: string): Promise<{
  listingId: string;
  listingName: string;
} | null> {
  if (!token || token.length < 20) return null;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listing_calendar_feeds")
    .select("listing_id")
    .eq("token", token)
    .maybeSingle();
  if (!data?.listing_id) return null;
  const { data: listing } = await supabase
    .from("listings")
    .select("id, name")
    .eq("id", data.listing_id)
    .maybeSingle();
  if (!listing?.id) return null;
  return { listingId: listing.id as string, listingName: (listing.name as string) || "Locale" };
}

function icsEscape(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll("\n", "\\n");
}

function icsStamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function localDateTime(date: string, time: string) {
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : "21:00";
  return `${date.replaceAll("-", "")}T${safeTime.replace(":", "")}00`;
}

function endDateTime(date: string, start: string, end: string) {
  const startSafe = /^\d{2}:\d{2}$/.test(start) ? start : "21:00";
  const endSafe = /^\d{2}:\d{2}$/.test(end) ? end : "02:00";
  if (endSafe <= startSafe) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + 1);
    const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
    return localDateTime(iso, endSafe);
  }
  return localDateTime(date, endSafe);
}

export async function buildListingIcs(listingId: string, listingName: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("availability_requests")
    .select("id, status, event_payload")
    .eq("location_id", listingId)
    .eq("status", "confirmed")
    .limit(200);

  const site = getSiteUrl();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//VibeUp//Calendario locale//IT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(`VibeUp – ${listingName}`)}`,
    "X-WR-TIMEZONE:Europe/Rome",
  ];

  for (const row of data ?? []) {
    const payload = row.event_payload as AvailabilityEventPayload | null;
    if (!payload?.date || !ISO_DATE.test(payload.date)) continue;
    const title = payload.title?.trim() || "Festa";
    const guests = Number(payload.guestCount) || 0;
    const requestUrl = `${site}/?tab=notifications&request=${encodeURIComponent(row.id as string)}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${row.id}@vibeup`,
      `DTSTAMP:${icsStamp(new Date())}`,
      `DTSTART;TZID=Europe/Rome:${localDateTime(payload.date, payload.time || "21:00")}`,
      `DTEND;TZID=Europe/Rome:${endDateTime(payload.date, payload.time || "21:00", payload.endTime || "02:00")}`,
      `SUMMARY:${icsEscape(`Festa VibeUp – ${title}`)}`,
      `DESCRIPTION:${icsEscape(`${guests} ospiti\n${requestUrl}`)}`,
      `URL:${requestUrl}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
