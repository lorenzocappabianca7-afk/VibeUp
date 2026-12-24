import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  deleteListingsCompletely,
  purgeOrphanAccountData,
} from "@/server/repositories/privacy-retention";
import { rateLimit } from "@/server/http/rate-limit";

export const runtime = "nodejs";

/** Deletes the signed-in Auth user (cascades to profiles). */
export async function POST(request: NextRequest) {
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

  try {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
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
