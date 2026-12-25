import { isListedAdminEmail } from "@/lib/admin-access";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";

export type ServerAdminAccess = "anonymous" | "forbidden" | "allowed";

/** Session mailbox checked against ADMIN_EMAILS. Anonymous when auth isn't configured. */
export async function getServerAdminAccess(): Promise<ServerAdminAccess> {
  try {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return "anonymous";
    return isListedAdminEmail(user.email) ? "allowed" : "forbidden";
  } catch {
    return "anonymous";
  }
}

/** True when the signed-in user owns at least one listing. */
export async function getServerVenueOwnerAccess(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const admin = getSupabaseAdmin();
    const { data } = await admin
      .from("listings")
      .select("id")
      .eq("owner_id", user.id)
      .limit(1)
      .maybeSingle();
    return Boolean(data?.id);
  } catch {
    return false;
  }
}
