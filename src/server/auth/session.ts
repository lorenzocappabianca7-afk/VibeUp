import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getSupabaseServer } from "@/lib/supabase/server";
import { confirmEmailLoginUser } from "@/server/auth/email-login";
import { applyPendingManagerAssignment } from "@/server/auth/manager-access";

export async function establishEmailSession(email: string) {
  const cleaned = email.trim().toLowerCase();
  const userId = await confirmEmailLoginUser(cleaned);
  if (!userId) return null;

  const admin = getSupabaseAdmin();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: cleaned,
  });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) return null;

  const supabase = await getSupabaseServer();
  const verified = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: hashed,
  });
  if (verified.error) return null;

  await applyPendingManagerAssignment(userId, cleaned);
  return { userId, email: cleaned };
}
