import { NextResponse, type NextRequest } from "next/server";
import { buildActivationUrl } from "@/lib/auth/activation";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { isTransactionalEmailConfigured } from "@/lib/email/mailer";
import { sendLoginEmail } from "@/lib/email/send-login-email";
import { parseSiteLocale } from "@/lib/demo/language";
import { getSiteUrl } from "@/lib/site";
import { sanitizeEmail, sanitizePlainText } from "@/lib/security/sanitize";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  ensureEmailLoginUser,
  issueEmailLoginToken,
  rememberEmailLoginMailId,
  type EmailLoginPurpose,
} from "@/server/auth/email-login";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

const GENERIC_OK = {
  ok: true,
  message: "Se l’indirizzo è corretto, ti abbiamo inviato un codice.",
};

function publicOrigin(request: NextRequest) {
  const host = request.nextUrl.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return request.nextUrl.origin;
  }
  return getSiteUrl().replace(/\/$/, "");
}

function parsePurpose(value: unknown): EmailLoginPurpose {
  if (value === "unlock" || value === "delete_account") return value;
  return "login";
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
  const name = sanitizePlainText(String(payload.name ?? ""), 80);
  const token = sanitizePlainText(String(payload.token ?? ""), 128).replace(
    /[^a-f0-9]/gi,
    "",
  );
  const nextPath = safeNextPath(String(payload.next ?? ""));
  const locale = parseSiteLocale(payload.locale);
  const purpose = parsePurpose(payload.purpose);

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Email non valida." }, { status: 400 });
  }

  const ipLimited = await rateLimit(request, {
    scope: "send-activation-ip",
    limit: 8,
    windowMs: 15 * 60_000,
  });
  if (ipLimited) return ipLimited;

  const emailLimited = await rateLimit(request, {
    scope: "send-activation-email",
    limit: 3,
    windowMs: 15 * 60_000,
    bucket: email,
  });
  if (emailLimited) return emailLimited;

  if (!isTransactionalEmailConfigured()) {
    return NextResponse.json(
      {
        error: "Invio email non configurato. Imposta RESEND_API_KEY su Vercel.",
      },
      { status: 503 },
    );
  }

  try {
    if (!isSupabaseConfigured() && token.length >= 32) {
      return NextResponse.json(GENERIC_OK);
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(GENERIC_OK);
    }

    if (purpose === "unlock" || purpose === "delete_account") {
      const supabase = await getSupabaseServer();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user?.email || user.email.trim().toLowerCase() !== email) {
        return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
      }
    } else {
      await ensureEmailLoginUser(email, name || email.split("@")[0] || "ciao");
    }

    const issued = await issueEmailLoginToken({ email, nextPath, purpose });
    const loginUrl = `${publicOrigin(request)}/auth/email-link?token=${encodeURIComponent(issued.token)}`;

    const result = await sendLoginEmail({
      to: email,
      name: name || email.split("@")[0] || "ciao",
      loginUrl,
      code: issued.code,
      locale,
    });

    if (!result.ok) {
      console.error("[send-activation] mail failed");
      return NextResponse.json(
        { error: "Non sono riuscito a inviare l’email di accesso." },
        { status: 503 },
      );
    }

    if (result.id) {
      await rememberEmailLoginMailId(email, result.id).catch(() => undefined);
    }

    return NextResponse.json(GENERIC_OK);
  } catch {
    console.error("[send-activation] request failed");
    return NextResponse.json(
      { error: "Non sono riuscito a inviare l’email di accesso." },
      { status: 503 },
    );
  }
}
