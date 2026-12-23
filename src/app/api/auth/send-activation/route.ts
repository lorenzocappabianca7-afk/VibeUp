import { NextResponse, type NextRequest } from "next/server";
import { buildActivationUrl } from "@/lib/auth/activation";
import {
  isActivationEmailConfigured,
  sendAccountActivationEmail,
} from "@/lib/email/send-activation-email";
import { getSiteUrl } from "@/lib/site";
import { sanitizeEmail, sanitizePlainText } from "@/lib/security/sanitize";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

function rewriteRedirect(actionLink: string, redirectTo: string) {
  try {
    const link = new URL(actionLink);
    link.searchParams.set("redirect_to", redirectTo);
    return link.toString();
  } catch {
    return actionLink;
  }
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
  const email = sanitizeEmail(String(payload.email ?? ""));
  const name = sanitizePlainText(String(payload.name ?? ""), 80);
  const token = sanitizePlainText(String(payload.token ?? ""), 128).replace(
    /[^a-f0-9]/gi,
    "",
  );
  const nextRaw = sanitizePlainText(String(payload.next ?? ""), 400);
  const nextPath =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Email non valida." }, { status: 400 });
  }

  if (!isActivationEmailConfigured()) {
    return NextResponse.json(
      {
        error: "Invio email non configurato. Imposta RESEND_API_KEY su Vercel.",
      },
      { status: 503 },
    );
  }

  try {
    let activateUrl: string | null = null;

    if (token.length >= 32) {
      activateUrl = buildActivationUrl(token);
    } else if (isSupabaseConfigured()) {
      const admin = getSupabaseAdmin();
      const host = request.nextUrl.hostname;
      const origin =
        host === "localhost" || host === "127.0.0.1"
          ? request.nextUrl.origin
          : getSiteUrl();
      const redirectTo = nextPath
        ? `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
        : `${origin}/auth/callback`;
      const { data, error } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email,
        options: { redirectTo },
      });
      if (error || !data?.properties?.action_link) {
        console.warn(
          "[send-activation] generateLink:",
          error?.message ?? "missing action_link",
        );
        return NextResponse.json({ ok: true });
      }
      activateUrl = rewriteRedirect(data.properties.action_link, redirectTo);
    } else {
      return NextResponse.json(
        { error: "Token di attivazione non valido." },
        { status: 400 },
      );
    }

    const result = await sendAccountActivationEmail({
      to: email,
      name: name || email.split("@")[0] || "ciao",
      activateUrl,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 503 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[send-activation]", error);
    return NextResponse.json(
      { error: "Non sono riuscito a inviare l’email di attivazione." },
      { status: 500 },
    );
  }
}
