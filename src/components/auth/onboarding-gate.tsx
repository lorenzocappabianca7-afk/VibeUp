"use client";

import { birthDateIssue } from "@/lib/calendar-date";
import { useEffect, useState, type FormEvent } from "react";

interface OnboardingState {
  needed: boolean;
  email: string;
  name: string;
  phone: string;
  birthDate: string;
  google: boolean;
  venuePending: boolean;
}

type FieldErrors = {
  name?: string;
  birthDate?: string;
  phone?: string;
  privacy?: string;
  intent?: string;
};

export function OnboardingGate({
  enabled,
  onDone,
  onSignOut,
}: {
  enabled: boolean;
  onDone: (intent: "party" | "venue") => void;
  onUnderage?: (message: string) => void;
  onSignOut: () => void | Promise<void>;
}) {
  const [state, setState] = useState<OnboardingState | null>(null);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [intent, setIntent] = useState<"party" | "venue" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setState(null);
      return;
    }
    let cancelled = false;
    void fetch("/api/auth/onboarding", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as OnboardingState;
      })
      .then((payload) => {
        if (cancelled || !payload) return;
        setState(payload);
        setName(payload.google ? payload.name || "" : "");
        setPhone(payload.phone || "");
        setBirthDate(payload.birthDate || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (!enabled || !state?.needed) return null;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (!name.trim()) next.name = "Inserisci nome e cognome.";
    const issue = birthDateIssue(birthDate);
    if (!birthDate.trim()) next.birthDate = "Inserisci la data di nascita.";
    else if (issue === "too_young") next.birthDate = "Devi avere almeno 14 anni.";
    else if (issue) next.birthDate = "Inserisci una data di nascita valida.";
    if (phone.replace(/\D/g, "").length < 8) {
      next.phone = "Inserisci un numero di telefono valido.";
    }
    if (!privacy) next.privacy = "Per entrare serve accettare la privacy.";
    if (!intent) next.intent = "Scegli cosa vuoi fare su VibeUp.";
    return next;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validate();
    setFieldErrors(nextErrors);
    setError("");
    if (Object.keys(nextErrors).length > 0) return;

    setBusy(true);
    const response = await fetch("/api/auth/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        name,
        birthDate,
        phone,
        privacyAccepted: privacy,
        intent,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      field?: string;
      intent?: "party" | "venue";
    };
    setBusy(false);
    if (!response.ok) {
      const message = payload.error || "Non sono riuscito a salvare i dati.";
      if (payload.field === "birthDate" || message.includes("14 anni")) {
        setFieldErrors({ birthDate: message });
      } else if (message.toLowerCase().includes("telefono")) {
        setFieldErrors({ phone: message });
      } else if (message.toLowerCase().includes("nome")) {
        setFieldErrors({ name: message });
      } else if (message.toLowerCase().includes("privacy")) {
        setFieldErrors({ privacy: message });
      } else {
        setError(message);
      }
      return;
    }
    setState((current) => (current ? { ...current, needed: false } : current));
    onDone(payload.intent ?? intent ?? "party");
  }

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
      <form
        onSubmit={(event) => void submit(event)}
        className="max-h-[100dvh] w-full max-w-sm overflow-y-auto rounded-t-3xl bg-surface p-6 shadow-xl sm:rounded-3xl"
      >
        <h2 className="text-xl font-bold text-primary-black">Il tuo primo accesso</h2>
        <p className="mt-2 text-sm text-primary-black/60">
          Ci servono pochi dati, una volta sola.
        </p>
        <label className="mt-4 block text-sm font-semibold text-primary-black">
          Nome e cognome
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base font-normal"
          />
        </label>
        {fieldErrors.name ? (
          <p className="mt-1 text-xs font-medium text-brand-pink">{fieldErrors.name}</p>
        ) : null}
        <p className="mt-2 text-xs text-primary-black/45">{state.email}</p>
        <label className="mt-3 block text-sm font-semibold text-primary-black">
          Data di nascita
          <input
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base font-normal"
          />
        </label>
        {fieldErrors.birthDate ? (
          <p className="mt-1 text-xs font-medium text-brand-pink">{fieldErrors.birthDate}</p>
        ) : null}
        <label className="mt-3 block text-sm font-semibold text-primary-black">
          Telefono
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base font-normal"
          />
        </label>
        {fieldErrors.phone ? (
          <p className="mt-1 text-xs font-medium text-brand-pink">{fieldErrors.phone}</p>
        ) : null}
        <label className="mt-3 flex items-start gap-2 text-sm text-primary-black/70">
          <input
            type="checkbox"
            checked={privacy}
            onChange={(event) => setPrivacy(event.target.checked)}
            className="mt-1"
          />
          <span>
            Accetto l’
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand-teal underline"
            >
              informativa privacy
            </a>{" "}
            di VibeUp.
          </span>
        </label>
        {fieldErrors.privacy ? (
          <p className="mt-1 text-xs font-medium text-brand-pink">{fieldErrors.privacy}</p>
        ) : null}
        <p className="mt-4 text-sm font-semibold text-primary-black">
          Cosa vuoi fare su VibeUp?
        </p>
        <div className="mt-2 grid gap-2">
          <button
            type="button"
            onClick={() => setIntent("party")}
            className={`rounded-2xl border-2 px-4 py-3 text-sm font-semibold ${
              intent === "party"
                ? "border-brand-teal bg-brand-teal/15 text-primary-black shadow-[0_0_0_3px_rgba(50,180,180,0.18)]"
                : "border-primary-black/10"
            }`}
          >
            Organizzo una festa
          </button>
          <button
            type="button"
            onClick={() => setIntent("venue")}
            className={`rounded-2xl border-2 px-4 py-3 text-sm font-semibold ${
              intent === "venue"
                ? "border-brand-teal bg-brand-teal/15 text-primary-black shadow-[0_0_0_3px_rgba(50,180,180,0.18)]"
                : "border-primary-black/10"
            }`}
          >
            Ho un locale
          </button>
        </div>
        {fieldErrors.intent ? (
          <p className="mt-1 text-xs font-medium text-brand-pink">{fieldErrors.intent}</p>
        ) : null}
        {error ? <p className="mt-3 text-xs font-medium text-brand-pink">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="mt-4 w-full rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-inverse disabled:opacity-60"
        >
          {busy ? "Salvo…" : "Continua"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void Promise.resolve(onSignOut()).finally(() => {
              window.location.assign("/");
            });
          }}
          className="mt-3 w-full text-center text-xs font-semibold text-primary-black/45"
        >
          Esci
        </button>
      </form>
    </div>
  );
}
