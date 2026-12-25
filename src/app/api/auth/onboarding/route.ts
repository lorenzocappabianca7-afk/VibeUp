import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  completeOnboarding,
  deleteUnderageAccount,
  loadOnboardingState,
} from "@/server/auth/onboarding";
import { clientIp, clientUserAgent } from "@/server/launch/request";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ needed: false });
  }
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
  }
  const state = await loadOnboardingState(user.id);
  if (!state) {
    return NextResponse.json({ error: "Profilo non trovato." }, { status: 404 });
  }
  return NextResponse.json(state);
}

export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  const limited = await rateLimit(request, {
    scope: "auth-onboarding",
    limit: 10,
    windowMs: 15 * 60_000,
  });
  if (limited) return limited;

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
  if (!user) {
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

  const intent = payload.intent === "venue" ? "venue" : "party";
  const result = await completeOnboarding({
    userId: user.id,
    name: String(payload.name ?? ""),
    birthDate: String(payload.birthDate ?? ""),
    phone: String(payload.phone ?? ""),
    privacyAccepted: payload.privacyAccepted === true,
    intent,
    ip: clientIp(request),
    userAgent: clientUserAgent(request),
  });

  if (!result.ok && result.error === "too_young") {
    const createdAt = user.created_at ? new Date(user.created_at).getTime() : 0;
    const freshlyCreated = Date.now() - createdAt < 24 * 60 * 60 * 1000;
    if (freshlyCreated) {
      await deleteUnderageAccount(user.id);
    }
    await supabase.auth.signOut();
    return NextResponse.json(
      {
        error:
          "VibeUp è pensato per chi ha almeno 14 anni. Non possiamo aprire questo account.",
        underage: true,
      },
      { status: 403 },
    );
  }
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, intent: result.intent });
}
