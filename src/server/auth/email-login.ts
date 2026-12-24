import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createEmailLoginToken,
  emailLoginExpiryIso,
  hashEmailLoginToken,
} from "@/lib/auth/email-login-token";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { findProfileByEmail } from "@/server/auth/manager-access";

const TABLE = "email_login_tokens";

export async function issueEmailLoginToken(input: {
  email: string;
  nextPath: string;
}) {
  const admin = getSupabaseAdmin();
  const email = input.email.trim().toLowerCase();
  const token = createEmailLoginToken();
  const tokenHash = hashEmailLoginToken(token);
  const nextPath = safeNextPath(input.nextPath);

  await admin.from(TABLE).delete().eq("email", email).is("used_at", null);

  const { error } = await admin.from(TABLE).insert({
    token_hash: tokenHash,
    email,
    next_path: nextPath,
    expires_at: emailLoginExpiryIso(),
  });
  if (error) throw new Error("token_store_failed");
  return { token, nextPath };
}

export async function rememberEmailLoginMailId(email: string, mailId: string) {
  const admin = getSupabaseAdmin();
  const cleaned = mailId.trim();
  if (!cleaned) return;
  await admin
    .from(TABLE)
    .update({ mail_id: cleaned })
    .eq("email", email.trim().toLowerCase())
    .is("used_at", null);
}

export async function consumeEmailLoginToken(token: string) {
  const cleaned = token.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleaned)) return null;
  const admin = getSupabaseAdmin();
  const tokenHash = hashEmailLoginToken(cleaned);
  const now = new Date().toISOString();

  const { data, error } = await admin
    .from(TABLE)
    .select("id, email, next_path, expires_at, used_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error || !data) return null;
  if (data.used_at) return null;
  if (new Date(data.expires_at).getTime() <= Date.now()) return null;

  const { data: updated, error: updateError } = await admin
    .from(TABLE)
    .update({ used_at: now })
    .eq("id", data.id)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (updateError || !updated) return null;

  return {
    email: String(data.email),
    nextPath: safeNextPath(String(data.next_path ?? "/")),
  };
}

export async function ensureEmailLoginUser(email: string, name: string) {
  const admin = getSupabaseAdmin();
  const cleaned = email.trim().toLowerCase();
  const existing = await findProfileByEmail(cleaned);
  if (existing?.id) return existing.id;

  const created = await admin.auth.admin.createUser({
    email: cleaned,
    email_confirm: false,
    user_metadata: { display_name: name || cleaned.split("@")[0] || "ciao" },
  });
  if (created.data.user?.id) return created.data.user.id;

  const again = await findProfileByEmail(cleaned);
  return again?.id ?? null;
}

export async function confirmEmailLoginUser(email: string) {
  const admin = getSupabaseAdmin();
  const profile = await findProfileByEmail(email);
  if (!profile?.id) return null;
  const { error } = await admin.auth.admin.updateUserById(profile.id, {
    email_confirm: true,
  });
  if (error) return null;
  return profile.id;
}
