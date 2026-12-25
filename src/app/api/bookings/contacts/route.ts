import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import { rateLimit } from "@/server/http/rate-limit";
import {
  findConfirmedRequestIdForParty,
  getPartyContactsForRequest,
} from "@/server/bookings/party-contacts";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "bookings-contacts-get",
    limit: 40,
    windowMs: 60_000,
  });
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase non configurato.", configured: false },
      { status: 503 },
    );
  }

  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Accedi per continuare.", configured: true },
      { status: 401 },
    );
  }

  const requestId = await findConfirmedRequestIdForParty({
    viewerId: user.id,
    requestId: request.nextUrl.searchParams.get("requestId")?.trim() || null,
    eventId: request.nextUrl.searchParams.get("eventId")?.trim() || null,
    locationId: request.nextUrl.searchParams.get("locationId")?.trim() || null,
  });
  if (!requestId) {
    return NextResponse.json({ ok: true, contact: null });
  }

  const result = await getPartyContactsForRequest({
    requestId,
    viewerId: user.id,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({
    ok: true,
    role: result.role,
    contact: result.contact,
  });
}
