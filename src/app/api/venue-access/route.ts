import { NextResponse, type NextRequest } from "next/server";
import { adminAlertEmails } from "@/lib/admin-access";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { sanitizeEmail, sanitizePlainText } from "@/lib/security/sanitize";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  const ipLimited = await rateLimit(request, {
    scope: "venue-access-ip",
    limit: 6,
    windowMs: 15 * 60_000,
  });
  if (ipLimited) return ipLimited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }

  const payload =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const venueName = sanitizePlainText(String(payload.venueName ?? ""), 120);
  const address = sanitizePlainText(String(payload.address ?? ""), 200);
  const phone = sanitizePlainText(String(payload.phone ?? ""), 32);
  const email = sanitizeEmail(String(payload.email ?? ""));

  if (!venueName || !address || phone.replace(/\D/g, "").length < 8 || !email) {
    return NextResponse.json(
      { error: "Inserisci nome locale, indirizzo, telefono ed email." },
      { status: 400 },
    );
  }

  const emailLimited = await rateLimit(request, {
    scope: "venue-access-email",
    limit: 3,
    windowMs: 15 * 60_000,
    bucket: email,
  });
  if (emailLimited) return emailLimited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Servizio non configurato." },
      { status: 503 },
    );
  }

  try {
    const admin = getSupabaseAdmin();
    const { error } = await admin.from("venue_access_requests").insert({
      venue_name: venueName,
      address,
      phone,
      email,
      status: "pending",
    });
    if (error) {
      console.error("[venue-access]", error.message);
      return NextResponse.json(
        { error: "Non sono riuscito a inviare la richiesta." },
        { status: 500 },
      );
    }

    const recipients = adminAlertEmails();
    const subject = `Richiesta accesso locale — ${venueName}`;
    const text = [
      "Nuova richiesta di accesso gestore.",
      `Locale: ${venueName}`,
      `Indirizzo: ${address}`,
      `Telefono: ${phone}`,
      `Email: ${email}`,
    ].join("\n");
    const html = `<p>Nuova richiesta di accesso gestore.</p>
<ul>
<li><strong>Locale:</strong> ${escapeHtml(venueName)}</li>
<li><strong>Indirizzo:</strong> ${escapeHtml(address)}</li>
<li><strong>Telefono:</strong> ${escapeHtml(phone)}</li>
<li><strong>Email:</strong> ${escapeHtml(email)}</li>
</ul>`;

    for (const to of recipients) {
      await sendTransactionalEmail({
        to,
        subject,
        text,
        html,
        marketingFooter: false,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[venue-access]", error);
    return NextResponse.json(
      { error: "Non sono riuscito a inviare la richiesta." },
      { status: 500 },
    );
  }
}
