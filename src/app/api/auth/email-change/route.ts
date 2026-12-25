import { NextResponse, type NextRequest } from "next/server";
import { sanitizeEmail, sanitizePlainText } from "@/lib/security/sanitize";
import {
  sendEmailChangeCodeEmail,
  sendEmailChangeNoticeEmail,
} from "@/lib/email/send-email-change-email";
import { isTransactionalEmailConfigured } from "@/lib/email/mailer";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  consumeEmailChangeCode,
  issueEmailChangeCode,
} from "@/server/auth/email-change";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Autenticazione non configurata." },
      { status: 503 },
    );
  }

  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  }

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

  const action = String(payload.action ?? "start");
  const ipLimited = await rateLimit(request, {
    scope: "email-change-ip",
    limit: 8,
    windowMs: 15 * 60_000,
  });
  if (ipLimited) return ipLimited;

  if (action === "confirm") {
    const code = sanitizePlainText(String(payload.code ?? ""), 6);
    const emailLimited = await rateLimit(request, {
      scope: "email-change-confirm",
      limit: 10,
      windowMs: 15 * 60_000,
      bucket: user.id,
    });
    if (emailLimited) return emailLimited;

    const consumed = await consumeEmailChangeCode(user.id, code);
    if (!consumed.ok) {
      const error =
        consumed.error === "locked"
          ? "Hai sbagliato il codice troppe volte. Richiedine uno nuovo."
          : consumed.error === "expired"
            ? "Il codice è scaduto. Richiedine uno nuovo."
            : consumed.error === "taken"
              ? "Questa email è già usata da un altro account."
              : "Codice non valido.";
      return NextResponse.json({ error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, email: consumed.email });
  }

  const nextEmail = sanitizeEmail(String(payload.email ?? ""));
  if (!nextEmail || !nextEmail.includes("@")) {
    return NextResponse.json({ error: "Email non valida." }, { status: 400 });
  }
  if (nextEmail === user.email.trim().toLowerCase()) {
    return NextResponse.json(
      { error: "Inserisci un indirizzo diverso da quello attuale." },
      { status: 400 },
    );
  }

  const emailLimited = await rateLimit(request, {
    scope: "email-change-start",
    limit: 3,
    windowMs: 15 * 60_000,
    bucket: user.id,
  });
  if (emailLimited) return emailLimited;

  if (!isTransactionalEmailConfigured()) {
    return NextResponse.json(
      { error: "Invio email non configurato." },
      { status: 503 },
    );
  }

  try {
    const issued = await issueEmailChangeCode(user.id, nextEmail);
    if (!issued.ok) {
      return NextResponse.json(
        { error: "Questa email è già usata da un altro account." },
        { status: 400 },
      );
    }
    const sent = await sendEmailChangeCodeEmail({
      to: issued.email,
      code: issued.code,
    });
    if (!sent.ok) {
      return NextResponse.json(
        { error: "Non sono riuscito a inviare il codice." },
        { status: 503 },
      );
    }
    await sendEmailChangeNoticeEmail({
      to: user.email,
      newEmail: issued.email,
    }).catch(() => undefined);
    return NextResponse.json({
      ok: true,
      message: "Ti abbiamo inviato un codice alla nuova email.",
    });
  } catch {
    return NextResponse.json(
      { error: "Non sono riuscito ad avviare il cambio email." },
      { status: 503 },
    );
  }
}
