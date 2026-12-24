import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseAnonKey, getSupabaseUrl } from "@/lib/supabase/env";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  confirmEmailLoginUser,
  consumeEmailLoginToken,
} from "@/server/auth/email-login";
import { applyPendingManagerAssignment } from "@/server/auth/manager-access";
import { rateLimit } from "@/server/http/rate-limit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, {
    scope: "email-link-consume",
    limit: 20,
    windowMs: 15 * 60_000,
  });
  if (limited) {
    return NextResponse.redirect(new URL("/?authError=link", request.url));
  }

  const token = request.nextUrl.searchParams.get("token")?.trim() ?? "";
  const fail = NextResponse.redirect(new URL("/?authError=link", request.url));

  if (!getSupabaseUrl() || !getSupabaseAnonKey()) return fail;

  try {
    const consumed = await consumeEmailLoginToken(token);
    if (!consumed) return fail;

    const userId = await confirmEmailLoginUser(consumed.email);
    if (!userId) return fail;

    const admin = getSupabaseAdmin();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: consumed.email,
    });
    const hashed = data?.properties?.hashed_token;
    if (error || !hashed) return fail;

    const supabase = await getSupabaseServer();
    const verified = await supabase.auth.verifyOtp({
      type: "email",
      token_hash: hashed,
    });
    if (verified.error) return fail;

    await applyPendingManagerAssignment(userId, consumed.email);

    const next = safeNextPath(consumed.nextPath);
    return NextResponse.redirect(new URL(next, request.url));
  } catch {
    return fail;
  }
}
