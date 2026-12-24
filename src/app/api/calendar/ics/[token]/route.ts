import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/server/http/rate-limit";
import {
  buildListingIcs,
  findFeedByToken,
} from "@/server/repositories/venue-calendar";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const limited = await rateLimit(request, {
    scope: "calendar-ics-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const { token } = await context.params;
  const feed = await findFeedByToken(token?.trim() ?? "");
  if (!feed) {
    return NextResponse.json({ error: "Calendario non trovato." }, { status: 404 });
  }

  const body = await buildListingIcs(feed.listingId, feed.listingName);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'inline; filename="vibeup-locale.ics"',
      "cache-control": "private, max-age=60",
    },
  });
}
