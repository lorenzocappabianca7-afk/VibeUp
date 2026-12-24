import { NextResponse, type NextRequest } from "next/server";
import { sanitizeEmail } from "@/lib/security/sanitize";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { applyManagerAssignment } from "@/server/auth/manager-access";
import { requireAdminSession } from "@/server/http/require-admin";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "admin-assign-manager",
    limit: 30,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON non valido." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const listingId = String(payload.listingId ?? "").trim();
  const email = sanitizeEmail(String(payload.email ?? ""));
  if (!listingId || !email) {
    return NextResponse.json(
      { error: "Inserisci locale ed email del gestore." },
      { status: 400 },
    );
  }

  const result = await applyManagerAssignment({ listingId, email });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    pending: result.pending,
    listingName: result.listingName,
  });
}
