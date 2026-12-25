import { NextResponse, type NextRequest } from "next/server";
import { sanitizeEmail, sanitizePlainText } from "@/lib/security/sanitize";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  consumeEmailLoginCode,
  type EmailLoginPurpose,
} from "@/server/auth/email-login";
import { establishEmailSession } from "@/server/auth/session";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

function parsePurpose(value: unknown): EmailLoginPurpose {
  if (value === "unlock" || value === "delete_account") return value;
  return "login";
}

function codeError(kind: "invalid" | "expired" | "locked") {
  if (kind === "locked") {
    return "Hai sbagliato il codice troppe volte. Richiedine uno nuovo.";
  }
  if (kind === "expired") {
    return "Il codice è scaduto. Richiedine uno nuovo.";
  }
  return "Codice non valido.";
}

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if ("password" in payload || "role" in payload) {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const email = sanitizeEmail(String(payload.email ?? ""));
  const code = sanitizePlainText(String(payload.code ?? ""), 6);
  const purpose = parsePurpose(payload.purpose);

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Email non valida." }, { status: 400 });
  }

  const ipLimited = await rateLimit(request, {
    scope: "verify-code-ip",
    limit: 20,
    windowMs: 15 * 60_000,
  });
  if (ipLimited) return ipLimited;

  const emailLimited = await rateLimit(request, {
    scope: "verify-code-email",
    limit: 10,
    windowMs: 15 * 60_000,
    bucket: email,
  });
  if (emailLimited) return emailLimited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Autenticazione non configurata." },
      { status: 503 },
    );
  }

  if (purpose === "unlock" || purpose === "delete_account") {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email || user.email.trim().toLowerCase() !== email) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
  }

  const consumed = await consumeEmailLoginCode({ email, code, purpose });
  if (!consumed.ok) {
    return NextResponse.json(
      { error: codeError(consumed.error) },
      { status: 400 },
    );
  }

  if (purpose === "delete_account") {
    return NextResponse.json({ ok: true, purpose });
  }

  if (purpose === "unlock") {
    return NextResponse.json({ ok: true, purpose });
  }

  const session = await establishEmailSession(consumed.email);
  if (!session) {
    return NextResponse.json(
      { error: "Non sono riuscito ad aprire la sessione." },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: true,
    purpose,
    next: consumed.nextPath,
  });
}
