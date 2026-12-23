import { canAccessAdminCatalog } from "@/lib/admin-access";
import { getSupabaseServer } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getProfileRole } from "@/server/repositories/bookings";
import { NextResponse } from "next/server";

export async function requireAdminSession() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Supabase non configurato." },
        { status: 503 },
      ),
    };
  }

  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Accedi per continuare." },
        { status: 401 },
      ),
    };
  }

  const role = await getProfileRole(user.id);
  if (!canAccessAdminCatalog(user.email ?? "", role as "admin" | null)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Accesso non autorizzato." },
        { status: 403 },
      ),
    };
  }

  return { ok: true as const, user };
}

export async function requireUserSession() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Supabase non configurato." },
        { status: 503 },
      ),
    };
  }

  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Accedi per continuare." },
        { status: 401 },
      ),
    };
  }

  return { ok: true as const, user };
}
