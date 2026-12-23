import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/server/http/rate-limit";
import { listBlockedDatesForListing } from "@/server/repositories/venue-calendar";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const limited = rateLimit(request, {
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

  const blocked = await listBlockedDatesForListing(listingId);
  return NextResponse.json({
    dates: blocked.map((item) => item.date),
  });
}
