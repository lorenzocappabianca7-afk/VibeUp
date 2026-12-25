import { NextResponse, type NextRequest } from "next/server";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  const limited = await rateLimit(request, {
    scope: "auth-register-ip",
    limit: 8,
    windowMs: 15 * 60_000,
  });
  if (limited) return limited;

  return NextResponse.json(
    {
      error:
        "La registrazione con password non è più disponibile. Entra con Google o con il codice email.",
    },
    { status: 410 },
  );
}
