import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import { rateLimit } from "@/server/http/rate-limit";
import {
  catalogRowToManagedListing,
  listOwnedCatalogRows,
} from "@/server/repositories/catalog";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "catalog-mine-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { listings: [], configured: false },
      { status: 200 },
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

  const rows = await listOwnedCatalogRows(user.id);
  const listings = rows
    .map((row) => catalogRowToManagedListing(row, user.email))
    .filter((listing) => Boolean(listing));

  return NextResponse.json({
    ok: true,
    configured: true,
    listings,
    count: listings.length,
  });
}
