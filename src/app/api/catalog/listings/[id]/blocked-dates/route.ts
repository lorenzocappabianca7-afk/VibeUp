import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/server/http/rate-limit";
import {
  listGoogleBusyDatesForListing,
  refreshListingGoogleBusyDay,
} from "@/server/calendar/venue-google";
import { listBlockedDatesForListing } from "@/server/repositories/venue-calendar";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const limited = await rateLimit(request, {
    scope: "catalog-blocked-dates-get",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const { id } = await context.params;
  const listingId = id?.trim() ?? "";
  if (!listingId) {
    return NextResponse.json({ dates: [] });
  }

  const date = request.nextUrl.searchParams.get("date")?.trim() ?? "";
  if (date) {
    await refreshListingGoogleBusyDay(listingId, date);
  }

  const [blocked, googleBusy] = await Promise.all([
    listBlockedDatesForListing(listingId),
    listGoogleBusyDatesForListing(listingId),
  ]);
  return NextResponse.json({
    dates: [...new Set([...blocked.map((item) => item.date), ...googleBusy])],
  });
}
