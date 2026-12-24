import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest } from "@/server/http/request-limits";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { listOwnedLocationIds } from "@/server/repositories/bookings";
import {
  disconnectVenueGoogle,
  getVenueGoogleStatus,
  listGoogleBusyDatesForOwner,
  syncVenueGoogleFreeBusy,
} from "@/server/calendar/venue-google";
import {
  blockListingDates,
  getOrCreateCalendarFeed,
  listBlockedDatesForOwner,
  markCalendarFeedCopied,
  rotateCalendarFeed,
  unblockListingDates,
} from "@/server/repositories/venue-calendar";

export const runtime = "nodejs";

async function requireUser() {
  if (!isSupabaseConfigured()) {
    return {
      error: NextResponse.json(
        { error: "Supabase non configurato.", configured: false },
        { status: 503 },
      ),
    };
  }
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Accedi per continuare.", configured: true },
        { status: 401 },
      ),
    };
  }
  return { user };
}

async function primaryListingId(userId: string, requested?: string) {
  const owned = await listOwnedLocationIds(userId);
  if (requested && owned.includes(requested)) return requested;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listings")
    .select("id")
    .eq("owner_id", userId)
    .eq("kind", "location")
    .order("name")
    .limit(1);
  return (data?.[0]?.id as string | undefined) ?? owned[0] ?? null;
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "manager-calendar-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const auth = await requireUser();
  if ("error" in auth && auth.error) return auth.error;

  const listingId = await primaryListingId(
    auth.user!.id,
    request.nextUrl.searchParams.get("listingId") ?? undefined,
  );
  if (!listingId) {
    return NextResponse.json({
      ok: true,
      listingId: null,
      blocked: [],
      feed: null,
      google: { connected: false, needsReconnect: false, updatedAt: null },
      googleBusy: [],
    });
  }

  const [blocked, feed, google, googleBusy] = await Promise.all([
    listBlockedDatesForOwner(auth.user!.id),
    getOrCreateCalendarFeed(auth.user!.id, listingId),
    getVenueGoogleStatus(listingId),
    listGoogleBusyDatesForOwner(auth.user!.id),
  ]);

  return NextResponse.json({
    ok: true,
    listingId,
    blocked,
    feed: feed
      ? { url: feed.url, copiedAt: feed.copiedAt, listingId: feed.listingId }
      : null,
    google,
    googleBusy,
  });
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "manager-calendar-post",
    limit: 40,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const tooLarge = rejectLargeRequest(request, 16 * 1024);
  if (tooLarge) return tooLarge;

  const auth = await requireUser();
  if ("error" in auth && auth.error) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON non valido." }, { status: 400 });
  }
  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const action = typeof payload.action === "string" ? payload.action : "";
  const listingId = await primaryListingId(
    auth.user!.id,
    typeof payload.listingId === "string" ? payload.listingId : undefined,
  );
  if (!listingId) {
    return NextResponse.json({ error: "Nessun locale collegato." }, { status: 400 });
  }

  if (action === "block") {
    const dates = Array.isArray(payload.dates)
      ? payload.dates.filter((item): item is string => typeof item === "string")
      : [];
    const result = await blockListingDates({
      userId: auth.user!.id,
      listingId,
      dates,
      reason: typeof payload.reason === "string" ? payload.reason : null,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, blocked: result.blocked });
  }

  if (action === "unblock") {
    const dates = Array.isArray(payload.dates)
      ? payload.dates.filter((item): item is string => typeof item === "string")
      : [];
    const result = await unblockListingDates({
      userId: auth.user!.id,
      listingId,
      dates,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "copy") {
    const feed = await markCalendarFeedCopied(auth.user!.id, listingId);
    if (!feed) {
      return NextResponse.json({ error: "Link calendario non disponibile." }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      feed: { url: feed.url, copiedAt: feed.copiedAt, listingId: feed.listingId },
    });
  }

  if (action === "disconnect-google") {
    await disconnectVenueGoogle(listingId);
    return NextResponse.json({
      ok: true,
      google: { connected: false, needsReconnect: false, updatedAt: null },
    });
  }

  if (action === "sync-google") {
    const google = await syncVenueGoogleFreeBusy(listingId);
    const googleBusy = await listGoogleBusyDatesForOwner(auth.user!.id);
    return NextResponse.json({ ok: true, google, googleBusy });
  }

  if (action === "rotate") {
    const feed = await rotateCalendarFeed(auth.user!.id, listingId);
    if (!feed) {
      return NextResponse.json({ error: "Rigenerazione non riuscita." }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      feed: { url: feed.url, copiedAt: feed.copiedAt, listingId: feed.listingId },
    });
  }

  return NextResponse.json({ error: "Azione non valida." }, { status: 400 });
}
