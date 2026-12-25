import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import { applyPendingManagerAssignment } from "@/server/auth/manager-access";

export const runtime = "nodejs";

/** Completes Google Sign-In (and leftover Supabase auth codes). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  if (!getSupabaseUrl() || !getSupabaseAnonKey()) {
    return NextResponse.redirect(`${origin}/`);
  }

  if (code) {
    try {
      const supabase = await getSupabaseServer();
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user?.id) {
        await applyPendingManagerAssignment(data.user.id, data.user.email);
      }
      if (error) {
        return NextResponse.redirect(`${origin}/?authError=callback`);
      }
    } catch {
      return NextResponse.redirect(`${origin}/?authError=callback`);
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}
