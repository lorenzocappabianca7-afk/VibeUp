import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createEmailLoginCode,
  createEmailLoginToken,
  EMAIL_CODE_MAX_ATTEMPTS,
  emailLoginExpiryIso,
  emailLoginHashesMatch,
  hashEmailLoginCode,
  hashEmailLoginToken,
  isEmailLoginCode,
} from "@/lib/auth/email-login-token";
import { safeNextPath } from "@/lib/auth/safe-next-path";
import { findProfileByEmail } from "@/server/auth/manager-access";

const TABLE = "email_login_tokens";

export type EmailLoginPurpose = "login" | "unlock" | "delete_account";

export async function issueEmailLoginToken(input: {
  email: string;
  nextPath: string;
  purpose?: EmailLoginPurpose;
}) {
  const admin = getSupabaseAdmin();
  const email = input.email.trim().toLowerCase();
  const purpose = input.purpose ?? "login";
  const token = createEmailLoginToken();
  const code = createEmailLoginCode();
  const tokenHash = hashEmailLoginToken(token);
  const codeHash = hashEmailLoginCode(email, code);
  const nextPath = safeNextPath(input.nextPath);

  await admin
    .from(TABLE)
    .delete()
    .eq("email", email)
    .eq("purpose", purpose)
    .is("used_at", null);

  const { error } = await admin.from(TABLE).insert({
    token_hash: tokenHash,
    code_hash: codeHash,
    email,
    next_path: nextPath,
    purpose,
    attempts: 0,
    expires_at: emailLoginExpiryIso(),
  });
  if (error) throw new Error("token_store_failed");
  return { token, code, nextPath, purpose };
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

async function markUsed(id: string) {
  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from(TABLE)
    .update({ used_at: now })
    .eq("id", id)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  return !error && Boolean(data);
}

export async function peekEmailLoginToken(token: string) {
  const cleaned = token.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(cleaned)) return null;
  const admin = getSupabaseAdmin();
  const tokenHash = hashEmailLoginToken(cleaned);
  const { data, error } = await admin
    .from(TABLE)
    .select("id, email, next_path, expires_at, used_at, purpose")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error || !data) return null;
  if (data.used_at) return { status: "used" as const };
  if (new Date(data.expires_at).getTime() <= Date.now()) {
    return { status: "expired" as const };
  }
  return {
    status: "ready" as const,
    email: String(data.email),
    nextPath: safeNextPath(String(data.next_path ?? "/")),
    purpose: String(data.purpose ?? "login") as EmailLoginPurpose,
  };
}

export async function consumeEmailLoginToken(token: string) {
  const peeked = await peekEmailLoginToken(token);
  if (!peeked || peeked.status !== "ready") return null;
  const admin = getSupabaseAdmin();
  const tokenHash = hashEmailLoginToken(token.trim().toLowerCase());
  const { data } = await admin
    .from(TABLE)
    .select("id")
    .eq("token_hash", tokenHash)
    .is("used_at", null)
    .maybeSingle();
  if (!data?.id) return null;
  const used = await markUsed(String(data.id));
  if (!used) return null;
  return {
    email: peeked.email,
    nextPath: peeked.nextPath,
    purpose: peeked.purpose,
  };
}

export async function consumeEmailLoginCode(input: {
  email: string;
  code: string;
  purpose?: EmailLoginPurpose;
}) {
  const email = input.email.trim().toLowerCase();
  const purpose = input.purpose ?? "login";
  if (!isEmailLoginCode(input.code)) {
    return { ok: false as const, error: "invalid" as const };
  }

  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from(TABLE)
    .select("id, code_hash, attempts, expires_at, used_at, next_path")
    .eq("email", email)
    .eq("purpose", purpose)
    .is("used_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data?.id || !data.code_hash) {
    return { ok: false as const, error: "invalid" as const };
  }
  if (new Date(String(data.expires_at)).getTime() <= Date.now()) {
    return { ok: false as const, error: "expired" as const };
  }
  if (Number(data.attempts ?? 0) >= EMAIL_CODE_MAX_ATTEMPTS) {
    return { ok: false as const, error: "locked" as const };
  }

  const expected = hashEmailLoginCode(email, input.code);
  if (!emailLoginHashesMatch(expected, String(data.code_hash))) {
    const attempts = Number(data.attempts ?? 0) + 1;
    await admin.from(TABLE).update({ attempts }).eq("id", data.id);
    if (attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      await markUsed(String(data.id));
      return { ok: false as const, error: "locked" as const };
    }
    return { ok: false as const, error: "invalid" as const };
  }

  const used = await markUsed(String(data.id));
  if (!used) return { ok: false as const, error: "invalid" as const };
  return {
    ok: true as const,
    email,
    nextPath: safeNextPath(String(data.next_path ?? "/")),
    purpose,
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
