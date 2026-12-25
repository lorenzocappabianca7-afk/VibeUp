"use client";

export async function requestEmailCode(input: {
  email: string;
  name?: string;
  next?: string;
  purpose?: "login" | "unlock" | "delete_account";
}) {
  const response = await fetch("/api/auth/send-activation", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(input),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };
  if (!response.ok) {
    return {
      ok: false as const,
      error: payload.error || "Invio email non riuscito.",
    };
  }
  return {
    ok: true as const,
    message:
      payload.message ||
      "Se l’indirizzo è corretto, ti abbiamo inviato un codice.",
  };
}

export async function verifyEmailCode(input: {
  email: string;
  code: string;
  purpose?: "login" | "unlock" | "delete_account";
}) {
  const response = await fetch("/api/auth/verify-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(input),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    next?: string;
  };
  if (!response.ok) {
    return {
      ok: false as const,
      error: payload.error || "Codice non valido.",
    };
  }
  return { ok: true as const, next: payload.next || "/" };
}

export async function startGoogleSignIn(next = "/") {
  const { getSupabaseBrowser } = await import("@/lib/supabase/browser");
  const supabase = getSupabaseBrowser();
  const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      scopes: "openid email profile",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) {
    return { ok: false as const, error: error.message };
  }
  return { ok: true as const };
}
