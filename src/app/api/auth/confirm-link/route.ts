import { NextResponse, type NextRequest } from "next/server";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { consumeEmailLoginToken } from "@/server/auth/email-login";
import { establishEmailSession } from "@/server/auth/session";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  const limited = await rateLimit(request, {
    scope: "email-link-consume",
    limit: 20,
    windowMs: 15 * 60_000,
  });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const token = sanitizePlainText(String(payload.token ?? ""), 128)
    .replace(/[^a-f0-9]/gi, "")
    .toLowerCase();

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Autenticazione non configurata." },
      { status: 503 },
    );
  }

  const consumed = await consumeEmailLoginToken(token);
  if (!consumed) {
    return NextResponse.json(
      { error: "Questo link non è più valido. Richiedi un nuovo codice." },
      { status: 400 },
    );
  }

  if (consumed.purpose !== "login") {
    return NextResponse.json(
      { error: "Questo link non è più valido. Richiedi un nuovo codice." },
      { status: 400 },
    );
  }

  const session = await establishEmailSession(consumed.email);
  if (!session) {
    return NextResponse.json(
      { error: "Non sono riuscito ad aprire la sessione." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, next: consumed.nextPath });
}
