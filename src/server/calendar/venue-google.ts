import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSiteUrl } from "@/lib/site";
import {
  checkGoogleCalendarAvailability,
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  isGoogleAuthError,
  revokeGoogleToken,
  updateGoogleCalendarEvent,
} from "@/server/calendar/google";
import {
  getCalendarConnectionOrNull,
} from "@/server/calendar/repository";
import type { AvailabilityRequest } from "@/types/availability-request";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const GOOGLE_SYNC_STALE_MS = 5 * 60_000;

export function isGoogleSyncStale(updatedAt: string | null) {
  if (!updatedAt) return true;
  const syncedAt = new Date(updatedAt).getTime();
  return !Number.isFinite(syncedAt) || Date.now() - syncedAt > GOOGLE_SYNC_STALE_MS;
}

function nextIsoDate(date: string) {
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
}

function romeOffsetForLocal(date: string, time: string) {
  for (const offset of ["+01:00", "+02:00"]) {
    const instant = new Date(`${date}T${time}${offset}`);
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Rome",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant);
    const read = (type: string) => parts.find((part) => part.type === type)?.value;
    const local = `${read("year")}-${read("month")}-${read("day")}T${read("hour")}:${read("minute")}`;
    if (local === `${date}T${time}`) return offset;
  }
  return "+01:00";
}

function romeDayRange(date: string) {
  const next = nextIsoDate(date);
  return {
    start: `${date}T00:00:00${romeOffsetForLocal(date, "00:00")}`,
    end: `${next}T00:00:00${romeOffsetForLocal(next, "00:00")}`,
  };
}

export interface VenueGoogleStatus {
  connected: boolean;
  needsReconnect: boolean;
  updatedAt: string | null;
}

function listingIdOf(request: AvailabilityRequest) {
  return request.eventPayload.locationId || request.locationId;
}

function romeDateTime(date: string, time: string) {
  const safeTime = /^\d{2}:\d{2}$/.test(time) ? time : "21:00";
  return `${date}T${safeTime}:00`;
}

function eventWindow(request: AvailabilityRequest) {
  const payload = request.eventPayload;
  const date = request.userSelectedDate || payload.date;
  const time = payload.time || "21:00";
  const endTime = payload.endTime || "02:00";
  const start = romeDateTime(date, time);
  let endDate = date;
  if (endTime <= time) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + 1);
    endDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
  }
  return {
    date,
    start,
    end: romeDateTime(endDate, endTime),
  };
}

function datesCovered(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
    return [];
  }
  const dates: string[] = [];
  const cursor = new Date(start);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  while (cursor < end) {
    dates.push(formatter.format(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  const last = formatter.format(new Date(end.getTime() - 1));
  if (!dates.includes(last)) dates.push(last);
  return dates.filter((date) => ISO_DATE.test(date));
}

async function markNeedsReconnect(listingId: string) {
  const supabase = getSupabaseAdmin();
  await supabase
    .from("provider_calendars")
    .update({ needs_reconnect: true, updated_at: new Date().toISOString() })
    .eq("provider_id", listingId)
    .eq("calendar_type", "google");
}

export async function getVenueGoogleStatus(
  listingId: string,
): Promise<VenueGoogleStatus> {
  if (!listingId) {
    return { connected: false, needsReconnect: false, updatedAt: null };
  }
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("provider_calendars")
    .select("revoked_at, needs_reconnect, last_freebusy_at, calendar_type")
    .eq("provider_id", listingId)
    .eq("calendar_type", "google")
    .maybeSingle();
  if (!data || data.revoked_at) {
    return { connected: false, needsReconnect: false, updatedAt: null };
  }
  return {
    connected: !data.needs_reconnect,
    needsReconnect: Boolean(data.needs_reconnect),
    updatedAt: (data.last_freebusy_at as string | null) ?? null,
  };
}

export async function listGoogleBusyDatesForListing(listingId: string) {
  if (!listingId) return [];
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listing_google_busy_dates")
    .select("busy_on")
    .eq("listing_id", listingId);
  return (data ?? []).map((row) => String(row.busy_on));
}

export async function listGoogleBusyDatesForOwner(userId: string) {
  const supabase = getSupabaseAdmin();
  const { data: listings } = await supabase
    .from("listings")
    .select("id")
    .eq("owner_id", userId);
  const ids = (listings ?? []).map((row) => row.id as string);
  if (ids.length === 0) return [];
  const { data } = await supabase
    .from("listing_google_busy_dates")
    .select("listing_id, busy_on")
    .in("listing_id", ids);
  return (data ?? []).map((row) => ({
    listingId: row.listing_id as string,
    date: String(row.busy_on),
  }));
}

export async function isListingDateGoogleBusy(listingId: string, date: string) {
  if (!listingId || !ISO_DATE.test(date)) return false;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listing_google_busy_dates")
    .select("busy_on")
    .eq("listing_id", listingId)
    .eq("busy_on", date)
    .maybeSingle();
  return Boolean(data?.busy_on);
}

export async function syncVenueGoogleFreeBusy(listingId: string) {
  const status = await getVenueGoogleStatus(listingId);
  if (!status.connected && !status.needsReconnect) return status;

  try {
    const connection = await getCalendarConnectionOrNull(listingId);
    if (!connection || connection.calendar_type !== "google") {
      return status;
    }
    const start = new Date();
    const end = new Date();
    end.setMonth(end.getMonth() + 12);
    const availability = await checkGoogleCalendarAvailability({
      connection,
      dataInizio: start.toISOString(),
      dataFine: end.toISOString(),
    });
    const dates = [
      ...new Set(
        availability.busy.flatMap((item) => datesCovered(item.start, item.end)),
      ),
    ];
    const supabase = getSupabaseAdmin();
    await supabase.from("listing_google_busy_dates").delete().eq("listing_id", listingId);
    if (dates.length > 0) {
      await supabase.from("listing_google_busy_dates").insert(
        dates.map((busy_on) => ({ listing_id: listingId, busy_on })),
      );
    }
    const syncedAt = new Date().toISOString();
    await supabase
      .from("provider_calendars")
      .update({
        last_freebusy_at: syncedAt,
        needs_reconnect: false,
        updated_at: syncedAt,
      })
      .eq("provider_id", listingId);
    return { connected: true, needsReconnect: false, updatedAt: syncedAt };
  } catch (error) {
    if (isGoogleAuthError(error)) {
      await markNeedsReconnect(listingId);
      return { connected: false, needsReconnect: true, updatedAt: status.updatedAt };
    }
    console.error("[google-calendar] freebusy sync failed");
    return status;
  }
}

export async function refreshListingGoogleBusyDay(listingId: string, date: string) {
  if (!listingId || !ISO_DATE.test(date)) {
    return getVenueGoogleStatus(listingId);
  }
  const status = await getVenueGoogleStatus(listingId);
  if (!status.connected) return status;
  if (!isGoogleSyncStale(status.updatedAt)) return status;

  try {
    const connection = await getCalendarConnectionOrNull(listingId);
    if (!connection || connection.calendar_type !== "google") return status;
    const range = romeDayRange(date);
    const availability = await checkGoogleCalendarAvailability({
      connection,
      dataInizio: range.start,
      dataFine: range.end,
    });
    const busy = availability.busy.some((item) =>
      datesCovered(item.start, item.end).includes(date),
    );
    const supabase = getSupabaseAdmin();
    if (busy) {
      await supabase.from("listing_google_busy_dates").upsert({
        listing_id: listingId,
        busy_on: date,
      });
    } else {
      await supabase
        .from("listing_google_busy_dates")
        .delete()
        .eq("listing_id", listingId)
        .eq("busy_on", date);
    }
    return status;
  } catch (error) {
    if (isGoogleAuthError(error)) {
      await markNeedsReconnect(listingId);
      return { connected: false, needsReconnect: true, updatedAt: status.updatedAt };
    }
    console.error("[google-calendar] day freebusy failed");
    return status;
  }
}

export async function syncAllVenueGoogleFreeBusy() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("provider_calendars")
    .select("provider_id")
    .eq("calendar_type", "google")
    .is("revoked_at", null);
  let synced = 0;
  for (const row of data ?? []) {
    await syncVenueGoogleFreeBusy(String(row.provider_id));
    synced += 1;
  }
  return { synced };
}

function eventInput(request: AvailabilityRequest) {
  const window = eventWindow(request);
  const guests = Number(request.eventPayload.guestCount) || 0;
  const title = request.eventPayload.title?.trim() || "Festa";
  const requestUrl = `${getSiteUrl()}/?tab=notifications&request=${encodeURIComponent(request.id)}`;
  return {
    provider_id: listingIdOf(request),
    data_inizio: window.start,
    data_fine: window.end,
    title: `Festa VibeUp – ${title}`,
    description: `${guests} ospiti\n${requestUrl}`,
    event_id: request.id,
  };
}

export async function syncVenueGoogleEvent(request: AvailabilityRequest) {
  const listingId = listingIdOf(request);
  if (!listingId || request.eventPayload.requestKind === "service") return;
  const status = await getVenueGoogleStatus(listingId);
  if (!status.connected) return;

  try {
    const connection = await getCalendarConnectionOrNull(listingId);
    if (!connection || connection.calendar_type !== "google") return;
    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("listing_google_events")
      .select("google_event_id")
      .eq("request_id", request.id)
      .maybeSingle();
    const input = eventInput(request);
    if (existing?.google_event_id) {
      await updateGoogleCalendarEvent({
        connection,
        eventId: existing.google_event_id as string,
        request: input,
      });
    } else {
      const created = await createGoogleCalendarEvent({ connection, request: input });
      await supabase.from("listing_google_events").upsert({
        request_id: request.id,
        listing_id: listingId,
        google_event_id: created.id,
        updated_at: new Date().toISOString(),
      });
    }
    await syncVenueGoogleFreeBusy(listingId);
  } catch (error) {
    if (isGoogleAuthError(error)) await markNeedsReconnect(listingId);
    else console.error("[google-calendar] event sync failed");
  }
}

export async function deleteVenueGoogleEvent(request: AvailabilityRequest) {
  const listingId = listingIdOf(request);
  if (!listingId) return;
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("listing_google_events")
    .select("google_event_id")
    .eq("request_id", request.id)
    .maybeSingle();
  if (!existing?.google_event_id) return;

  try {
    const connection = await getCalendarConnectionOrNull(listingId);
    if (connection?.calendar_type === "google") {
      await deleteGoogleCalendarEvent({
        connection,
        eventId: existing.google_event_id as string,
      });
    }
  } catch (error) {
    if (isGoogleAuthError(error)) await markNeedsReconnect(listingId);
    else console.error("[google-calendar] event delete failed");
  }

  await supabase.from("listing_google_events").delete().eq("request_id", request.id);
  await syncVenueGoogleFreeBusy(listingId);
}

export async function disconnectVenueGoogle(listingId: string) {
  const supabase = getSupabaseAdmin();
  const { data: events } = await supabase
    .from("listing_google_events")
    .select("request_id, google_event_id")
    .eq("listing_id", listingId);

  try {
    const connection = await getCalendarConnectionOrNull(listingId);
    if (connection?.calendar_type === "google") {
      for (const event of events ?? []) {
        await deleteGoogleCalendarEvent({
          connection,
          eventId: event.google_event_id as string,
        });
      }
      await revokeGoogleToken(connection);
    }
  } catch {
    /* Revoca best-effort: i token vanno comunque cancellati. */
  }

  await supabase.from("listing_google_events").delete().eq("listing_id", listingId);
  await supabase.from("listing_google_busy_dates").delete().eq("listing_id", listingId);
  await supabase
    .from("provider_calendars")
    .update({
      revoked_at: new Date().toISOString(),
      access_token_encrypted: null,
      refresh_token_encrypted: null,
      needs_reconnect: false,
      updated_at: new Date().toISOString(),
    })
    .eq("provider_id", listingId)
    .eq("calendar_type", "google");
}
