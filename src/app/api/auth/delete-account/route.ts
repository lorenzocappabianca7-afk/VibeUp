import { NextResponse, type NextRequest } from "next/server";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { consumeEmailLoginCode } from "@/server/auth/email-login";
import {
  deleteListingsCompletely,
  purgeOrphanAccountData,
} from "@/server/repositories/privacy-retention";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest, REQUEST_LIMITS } from "@/server/http/request-limits";

export const runtime = "nodejs";

/** Deletes the signed-in Auth user after a one-time email code. */
export async function POST(request: NextRequest) {
  const tooLarge = rejectLargeRequest(request, REQUEST_LIMITS.quoteBodyBytes);
  if (tooLarge) return tooLarge;

  const limited = await rateLimit(request, {
    scope: "auth-delete-account",
    limit: 5,
    windowMs: 15 * 60_000,
  });
  if (limited) return limited;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Autenticazione non configurata." },
      { status: 503 },
    );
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
  const code = sanitizePlainText(String(payload.code ?? ""), 6);

  try {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user?.email) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }

    const consumed = await consumeEmailLoginCode({
      email: user.email,
      code,
      purpose: "delete_account",
    });
    if (!consumed.ok) {
      const error =
        consumed.error === "locked"
          ? "Hai sbagliato il codice troppe volte. Richiedine uno nuovo."
          : consumed.error === "expired"
            ? "Il codice è scaduto. Richiedine uno nuovo."
            : "Codice non valido.";
      return NextResponse.json({ error }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: owned } = await admin
      .from("listings")
      .select("id")
      .eq("owner_id", user.id);
    const listingIds = (owned ?? []).map((row) => String(row.id));
    if (listingIds.length > 0) {
      await deleteListingsCompletely(listingIds);
    }
    await admin.from("chat_participants").delete().eq("app_user_id", user.id);

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error("[delete-account]", error.message);
      return NextResponse.json(
        { error: "Non sono riuscito a eliminare l’account." },
        { status: 500 },
      );
    }

    await purgeOrphanAccountData();
    await supabase.auth.signOut();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[delete-account]", error);
    return NextResponse.json(
      { error: "Non sono riuscito a eliminare l’account." },
      { status: 500 },
    );
  }
}
