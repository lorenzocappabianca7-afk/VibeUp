import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  exchangeGoogleCodeForTokens,
  getGoogleAccountEmail,
  parseGoogleOAuthState,
} from "@/server/calendar/google";
import {
  getCalendarConnectionOrNull,
  saveCalendarConnection,
} from "@/server/calendar/repository";
import {
  getVenueGoogleStatus,
  syncVenueGoogleFreeBusy,
} from "@/server/calendar/venue-google";
import { rateLimit } from "@/server/http/rate-limit";
import { listOwnedLocationIds } from "@/server/repositories/bookings";

export const runtime = "nodejs";

function calendarRedirect(
  request: NextRequest,
  result: "connected" | "syncing" | "error",
) {
  const redirectUrl = new URL("/?tab=calendar", request.url);
  redirectUrl.searchParams.set("calendar", result);
  return NextResponse.redirect(redirectUrl);
}

function safeCallbackReason(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/invalid_grant/i.test(message)) return "invalid_grant";
  if (/Connessione calendario non salvata/i.test(message)) return "save_failed";
  if (/refresh|permesso permanente/i.test(message)) return "missing_refresh";
  if (/access token/i.test(message)) return "missing_access";
  if (/State OAuth/i.test(message)) return "invalid_state";
  if (/freebusy/i.test(message)) return "freebusy_failed";
  return "callback_failed";
}

async function redirectForExistingConnection(
  request: NextRequest,
  listingId: string,
) {
  const status = await getVenueGoogleStatus(listingId);
  if (!status.connected && !status.needsReconnect) return null;
  const synced = await syncVenueGoogleFreeBusy(listingId);
  return calendarRedirect(
    request,
    synced.connected && synced.updatedAt ? "connected" : "syncing",
  );
}

export async function GET(request: NextRequest) {
  let listingId: string | null = null;
  try {
    const limited = await rateLimit(request, {
      scope: "google-calendar-callback",
      limit: 60,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const params = request.nextUrl.searchParams;
    const code = params.get("code");
    if (params.get("error") || !code) {
      return calendarRedirect(request, "error");
    }
    const state = parseGoogleOAuthState(params.get("state"));
    listingId = state.providerId;

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Supabase non configurato." },
        { status: 503 },
      );
    }

    const supabase = await getSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.redirect(new URL("/?tab=profile", request.url));
    }
    const owned = await listOwnedLocationIds(user.id);
    if (!owned.includes(state.providerId)) {
      return NextResponse.json(
        { error: "Locale non autorizzato." },
        { status: 403 },
      );
    }

    let tokens;
    try {
      tokens = await exchangeGoogleCodeForTokens(code);
    } catch (error) {
      const existing = await redirectForExistingConnection(
        request,
        state.providerId,
      );
      if (existing) return existing;
      throw error;
    }

    const existing = await getCalendarConnectionOrNull(state.providerId);
    const refreshToken =
      tokens.refresh_token ||
      (existing?.calendar_type === "google" ? existing.refresh_token : null);
    if (!refreshToken) {
      throw new Error(
        "Google non ha restituito il permesso permanente. Riprova e accetta tutti i permessi.",
      );
    }
    if (!tokens.access_token) {
      throw new Error("Google non ha restituito access token.");
    }

    const email = await getGoogleAccountEmail(tokens.access_token);
    const expiresAt = tokens.expiry_date
      ? new Date(tokens.expiry_date).toISOString()
      : null;

    await saveCalendarConnection({
      providerId: state.providerId,
      providerRole: "venue_manager",
      providerName: state.providerName,
      calendarType: "google",
      accountEmail: email,
      calendarId: "primary",
      accessToken: tokens.access_token ?? null,
      refreshToken,
      scope: Array.isArray(tokens.scope) ? tokens.scope.join(" ") : tokens.scope ?? "",
      tokenType: tokens.token_type ?? "Bearer",
      expiresAt,
    });

    const synced = await syncVenueGoogleFreeBusy(state.providerId);
    return calendarRedirect(
      request,
      synced.connected && synced.updatedAt ? "connected" : "syncing",
    );
  } catch (error) {
    console.error("[google-calendar] callback failed", safeCallbackReason(error));
    if (listingId) {
      const existing = await redirectForExistingConnection(request, listingId);
      if (existing) return existing;
    }
    return calendarRedirect(request, "error");
  }
}
