import {
  createEmailLoginCode,
  EMAIL_CODE_MAX_ATTEMPTS,
  emailLoginExpiryIso,
  emailLoginHashesMatch,
  hashEmailLoginCode,
  isEmailLoginCode,
} from "@/lib/auth/email-login-token";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { findProfileByEmail } from "@/server/auth/manager-access";

const TABLE = "email_change_requests";

export async function issueEmailChangeCode(userId: string, newEmail: string) {
  const admin = getSupabaseAdmin();
  const email = newEmail.trim().toLowerCase();
  const taken = await findProfileByEmail(email);
  if (taken?.id && taken.id !== userId) {
    return { ok: false as const, error: "taken" as const };
  }

  const code = createEmailLoginCode();
  const { error } = await admin.from(TABLE).upsert({
    user_id: userId,
    new_email: email,
    code_hash: hashEmailLoginCode(email, code),
    attempts: 0,
    expires_at: emailLoginExpiryIso(),
    created_at: new Date().toISOString(),
  });
  if (error) throw new Error("email_change_store_failed");
  return { ok: true as const, code, email };
}

export async function consumeEmailChangeCode(userId: string, code: string) {
  if (!isEmailLoginCode(code)) {
    return { ok: false as const, error: "invalid" as const };
  }
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from(TABLE)
    .select("user_id, new_email, code_hash, attempts, expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return { ok: false as const, error: "invalid" as const };
  if (new Date(String(data.expires_at)).getTime() <= Date.now()) {
    return { ok: false as const, error: "expired" as const };
  }
  if (Number(data.attempts ?? 0) >= EMAIL_CODE_MAX_ATTEMPTS) {
    return { ok: false as const, error: "locked" as const };
  }

  const email = String(data.new_email);
  const expected = hashEmailLoginCode(email, code);
  if (!emailLoginHashesMatch(expected, String(data.code_hash))) {
    const attempts = Number(data.attempts ?? 0) + 1;
    await admin.from(TABLE).update({ attempts }).eq("user_id", userId);
    if (attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      await admin.from(TABLE).delete().eq("user_id", userId);
      return { ok: false as const, error: "locked" as const };
    }
    return { ok: false as const, error: "invalid" as const };
  }

  const taken = await findProfileByEmail(email);
  if (taken?.id && taken.id !== userId) {
    return { ok: false as const, error: "taken" as const };
  }

  const { error: authError } = await admin.auth.admin.updateUserById(userId, {
    email,
    email_confirm: true,
  });
  if (authError) return { ok: false as const, error: "update" as const };

  await admin.from("profiles").update({ email }).eq("id", userId);
  await admin.from(TABLE).delete().eq("user_id", userId);
  return { ok: true as const, email };
}
