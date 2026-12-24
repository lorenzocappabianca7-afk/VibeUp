import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

function getClientIp(request: NextRequest): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  return (
    forwardedFor?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "anonymous"
  );
}

function tooMany(retryAfter: number) {
  return NextResponse.json(
    {
      error: "Troppe richieste. Riprova tra qualche istante.",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, retryAfter)),
      },
    },
  );
}

export async function rateLimit(
  request: NextRequest,
  options: { scope: string; limit: number; windowMs: number; bucket?: string },
): Promise<NextResponse | null> {
  const key = options.bucket
    ? `${options.scope}:${options.bucket}`
    : `${options.scope}:${getClientIp(request)}`;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Servizio temporaneamente non disponibile." },
      { status: 503 },
    );
  }

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_key: key.slice(0, 300),
      p_limit: options.limit,
      p_window_ms: options.windowMs,
    });
    if (error) {
      console.error("[rate-limit]", error.message);
      return NextResponse.json(
        { error: "Servizio temporaneamente non disponibile." },
        { status: 503 },
      );
    }
    const row = Array.isArray(data) ? data[0] : data;
    const allowed = Boolean(
      row && typeof row === "object" && "allowed" in row
        ? (row as { allowed?: boolean }).allowed
        : false,
    );
    if (allowed) return null;
    const retryAfter = Number(
      row && typeof row === "object" && "retry_after" in row
        ? (row as { retry_after?: number }).retry_after
        : 1,
    );
    return tooMany(Number.isFinite(retryAfter) ? retryAfter : 1);
  } catch (error) {
    console.error("[rate-limit]", error);
    return NextResponse.json(
      { error: "Servizio temporaneamente non disponibile." },
      { status: 503 },
    );
  }
}
