import { createHash } from "node:crypto";
import { birthDateIssue } from "@/lib/calendar-date";
import { LEGAL_VERSIONS } from "@/content/legal";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { sanitizePlainText } from "@/lib/security/sanitize";

export async function loadOnboardingState(userId: string) {
  const admin = getSupabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select(
      "id, email, display_name, phone, birth_date, onboarding_completed_at, signup_intent, role",
    )
    .eq("id", userId)
    .maybeSingle();
  if (!profile) return null;

  const { data: authUser } = await admin.auth.admin.getUserById(userId);
  const meta = authUser.user?.user_metadata ?? {};
  const google =
    authUser.user?.app_metadata?.provider === "google" ||
    (Array.isArray(authUser.user?.app_metadata?.providers) &&
      authUser.user.app_metadata.providers.includes("google"));
  const googleName =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";

  const { data: pending } = await admin
    .from("venue_access_requests")
    .select("id, status")
    .eq("email", String(profile.email ?? "").toLowerCase())
    .eq("status", "pending")
    .limit(1)
    .maybeSingle();

  return {
    needed: !profile.onboarding_completed_at,
    email: String(profile.email ?? ""),
    name:
      google && googleName && !googleName.includes("@")
        ? String(googleName)
        : "",
    phone: profile.phone ? String(profile.phone) : "",
    birthDate: profile.birth_date ? String(profile.birth_date) : "",
    signupIntent: profile.signup_intent ? String(profile.signup_intent) : null,
    role: String(profile.role ?? "consumer"),
    venuePending: Boolean(pending?.id),
    google: Boolean(google),
  };
}

export async function completeOnboarding(input: {
  userId: string;
  name: string;
  birthDate: string;
  phone: string;
  privacyAccepted: boolean;
  intent: "party" | "venue";
  ip: string;
  userAgent: string | null;
}) {
  const name = sanitizePlainText(input.name, 80);
  const phone = sanitizePlainText(input.phone, 32);
  const birthDate = input.birthDate.trim();
  if (!name) return { ok: false as const, error: "Inserisci il nome." };
  if (phone.replace(/\D/g, "").length < 8) {
    return { ok: false as const, error: "Inserisci un numero di telefono valido." };
  }
  if (!input.privacyAccepted) {
    return { ok: false as const, error: "Per entrare serve accettare la privacy." };
  }
  if (!birthDate) {
    return { ok: false as const, error: "Inserisci la data di nascita." };
  }
  const issue = birthDateIssue(birthDate);
  if (issue === "too_young") {
    return { ok: false as const, error: "too_young" as const };
  }
  if (issue) {
    return { ok: false as const, error: "Inserisci una data di nascita valida." };
  }

  const admin = getSupabaseAdmin();
  const now = new Date().toISOString();
  const { error } = await admin
    .from("profiles")
    .update({
      display_name: name,
      phone,
      birth_date: birthDate,
      signup_intent: input.intent,
      onboarding_completed_at: now,
      updated_at: now,
    })
    .eq("id", input.userId);
  if (error) return { ok: false as const, error: "Non sono riuscito a salvare i dati." };

  await admin.auth.admin.updateUserById(input.userId, {
    user_metadata: { display_name: name, phone },
  });

  const ipHash = createHash("sha256")
    .update(`vibeup-consent:${input.ip}`)
    .digest("hex");
  await admin.from("consent_log").insert({
    user_id: input.userId,
    signup_id: null,
    kind: "privacy",
    granted: true,
    text_version: LEGAL_VERSIONS.privacy,
    ip_hash: ipHash,
    user_agent: input.userAgent,
  });

  return { ok: true as const, intent: input.intent };
}

export async function deleteUnderageAccount(userId: string) {
  const admin = getSupabaseAdmin();
  await admin.auth.admin.deleteUser(userId);
}
