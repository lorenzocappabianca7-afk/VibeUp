import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import { buildGoogleCalendarOAuthUrl } from "@/server/calendar/google";
import { rateLimit } from "@/server/http/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { listOwnedLocationIds } from "@/server/repositories/bookings";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const limited = await rateLimit(request, {
      scope: "google-calendar-start",
      limit: 60,
      windowMs: 60_000,
    });
    if (limited) return limited;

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
    const requested = request.nextUrl.searchParams.get("listingId")?.trim() ?? "";
    let listingId =
      requested && owned.includes(requested) ? requested : null;
    if (!listingId) {
      const admin = getSupabaseAdmin();
      const { data } = await admin
        .from("listings")
        .select("id")
        .eq("owner_id", user.id)
        .eq("kind", "location")
        .order("name")
        .limit(1);
      listingId = (data?.[0]?.id as string | undefined) ?? owned[0] ?? null;
    }
    if (!listingId) {
      return NextResponse.json(
        { error: "Nessun locale collegato." },
        { status: 400 },
      );
    }

    const url = buildGoogleCalendarOAuthUrl({
      providerId: listingId,
      providerRole: "venue_manager",
      providerName: listingId,
      redirectPath: "/?tab=calendar",
    });

    return NextResponse.redirect(url);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Impossibile avviare OAuth Google.",
      },
      { status: 400 },
    );
  }
}
