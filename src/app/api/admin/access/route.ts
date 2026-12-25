import { NextResponse, type NextRequest } from "next/server";
import { getServerAdminAccess } from "@/lib/auth/staff-access";
import { rateLimit } from "@/server/http/rate-limit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "admin-access-get",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const access = await getServerAdminAccess();
  return NextResponse.json(
    { allowed: access === "allowed" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
