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

export function OnboardingGate({
  enabled,
  onDone,
  onUnderage,
  onSignOut,
}: {
  enabled: boolean;
  onDone: (intent: "party" | "venue") => void;
  onUnderage: (message: string) => void;
  onSignOut: () => void | Promise<void>;
}) {
  const [state, setState] = useState<OnboardingState | null>(null);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [privacy, setPrivacy] = useState(false);
  const [intent, setIntent] = useState<"party" | "venue" | null>(null);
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
        setName(payload.name || "");
        setPhone(payload.phone || "");
        setBirthDate(payload.birthDate || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  if (!enabled || !state?.needed) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!intent) {
      setError("Scegli come vuoi usare VibeUp.");
      return;
    }
    if (birthDateIssue(birthDate) === "too_young") {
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
      };
      setBusy(false);
      onUnderage(
        payload.error ||
          "VibeUp è pensato per chi ha almeno 14 anni. Non possiamo aprire questo account.",
      );
      return;
    }
    setBusy(true);
    setError("");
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
      underage?: boolean;
      intent?: "party" | "venue";
    };
    setBusy(false);
    if (payload.underage) {
      onUnderage(
        payload.error ||
          "VibeUp è pensato per chi ha almeno 14 anni. Non possiamo aprire questo account.",
      );
      return;
    }
    if (!response.ok) {
      setError(payload.error || "Non sono riuscito a salvare i dati.");
      return;
    }
    setState((current) => (current ? { ...current, needed: false } : current));
    onDone(payload.intent ?? intent);
  }

  const needsName = !state.google || !name.trim();

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6">
      <form
        onSubmit={(event) => void submit(event)}
        className="w-full max-w-sm rounded-t-3xl bg-surface p-6 shadow-xl sm:rounded-3xl"
      >
        <h2 className="text-xl font-bold text-primary-black">Il tuo primo accesso</h2>
        <p className="mt-2 text-sm text-primary-black/60">
          Ci servono pochi dati, una volta sola.
        </p>
        {needsName || !state.google ? (
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome"
            className="mt-4 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base"
          />
        ) : (
          <p className="mt-4 text-sm font-semibold text-primary-black">{name}</p>
        )}
        <p className="mt-2 text-xs text-primary-black/45">{state.email}</p>
        <input
          type="date"
          value={birthDate}
          onChange={(event) => setBirthDate(event.target.value)}
          className="mt-3 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base"
        />
        <input
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Telefono"
          className="mt-3 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base"
        />
        <label className="mt-3 flex items-start gap-2 text-sm text-primary-black/70">
          <input
            type="checkbox"
            checked={privacy}
            onChange={(event) => setPrivacy(event.target.checked)}
            className="mt-1"
          />
          Accetto l’informativa privacy di VibeUp.
        </label>
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            onClick={() => setIntent("party")}
            className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
              intent === "party"
                ? "border-brand-teal bg-brand-teal/10"
                : "border-primary-black/10"
            }`}
          >
            Organizzo una festa
          </button>
          <button
            type="button"
            onClick={() => setIntent("venue")}
            className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${
              intent === "venue"
                ? "border-brand-teal bg-brand-teal/10"
                : "border-primary-black/10"
            }`}
          >
            Ho un locale
          </button>
        </div>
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
