import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { requireAdminSession } from "@/server/http/require-admin";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";
import { restoreShowcaseDemoData } from "@/server/showcase/restore-demo";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "admin-restore-showcase",
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase non configurato." },
      { status: 503 },
    );
  }

  const admin = await requireAdminSession();
  if (!admin.ok) return admin.response;

  const result = await restoreShowcaseDemoData();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
