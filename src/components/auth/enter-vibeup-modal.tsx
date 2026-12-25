"use client";

import { requestEmailCode, startGoogleSignIn, verifyEmailCode } from "@/lib/auth/passwordless";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import { Mail, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

interface EnterVibeUpModalProps {
  open: boolean;
  reason?: string;
  initialEmail?: string;
  nextPath?: string;
  onClose: () => void;
  onEntered: () => void | Promise<void>;
}

export function EnterVibeUpModal({
  open,
  reason = "Entra con Google oppure con il codice che ti mandiamo via email.",
  initialEmail = "",
  nextPath = "/",
  onClose,
  onEntered,
}: EnterVibeUpModalProps) {
  const [step, setStep] = useState<"choose" | "email" | "code">("choose");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    queueMicrotask(() => {
      setStep(initialEmail ? "email" : "choose");
      setEmail(initialEmail.trim().toLowerCase());
      setCode("");
      setError("");
      setInfo("");
      setBusy(false);
    });
  }, [open, initialEmail]);

  if (!open) return null;

  async function handleGoogle() {
    setBusy(true);
    setError("");
    const result = await startGoogleSignIn(nextPath);
    if (!result.ok) {
      setBusy(false);
      setError(result.error);
    }
  }

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed.includes("@")) {
      setError("Inserisci un’email valida.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await requestEmailCode({
      email: trimmed,
      name: trimmed.split("@")[0] || "ciao",
      next: nextPath,
      purpose: "login",
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setInfo(result.message);
    setStep("code");
  }

  async function confirmCode(event: FormEvent) {
    event.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError("Inserisci il codice a 6 cifre.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await verifyEmailCode({
      email: trimmedEmail,
      code: trimmedCode,
      purpose: "login",
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await onEntered();
  }

  return (
    <div
      className="vibe-overlay-enter fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-6"
      data-overlay-open="true"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Chiudi"
        onClick={onClose}
      />
      <div
        className="vibe-sheet-enter relative w-full max-w-sm rounded-t-3xl bg-surface p-6 shadow-xl sm:rounded-3xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="enter-vibeup-title"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary-black/5"
          aria-label="Chiudi"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <h2
          id="enter-vibeup-title"
          className="pr-10 text-xl font-bold text-primary-black"
        >
          Entra in VibeUp
        </h2>
        <p className="mt-2 text-sm text-primary-black/60">{reason}</p>

        {step === "choose" ? (
          <div className="mt-5 space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="flex h-12 w-full items-center justify-center rounded-2xl border border-black/10 bg-white text-sm font-semibold text-[#0F0F11] disabled:opacity-60"
            >
              Continua con Google
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStep("email")}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-paper text-sm font-semibold text-ink-inverse disabled:opacity-60"
            >
              <Mail className="h-4 w-4" aria-hidden />
              Continua con email
            </button>
            <div className="hidden" hidden aria-hidden="true">
              <button type="button">Continua con Apple</button>
            </div>
          </div>
        ) : null}

        {step === "email" ? (
          <form className="mt-5 space-y-3" onSubmit={(event) => void sendCode(event)}>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="La tua email"
              className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base text-primary-black outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-inverse disabled:opacity-60"
            >
              {busy ? "Invio…" : "Ricevi il codice"}
            </button>
            <button
              type="button"
              onClick={() => setStep("choose")}
              className="w-full text-center text-xs font-semibold text-primary-black/45"
            >
              Indietro
            </button>
          </form>
        ) : null}

        {step === "code" ? (
          <form className="mt-5 space-y-3" onSubmit={(event) => void confirmCode(event)}>
            <p className="text-sm text-primary-black/60">
              Inserisci il codice a 6 cifre inviato a {email.trim().toLowerCase()}.
            </p>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="000000"
              className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-center text-2xl tracking-[0.3em] text-primary-black outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-inverse disabled:opacity-60"
            >
              {busy ? "Verifico…" : "Entra"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void sendCode()}
              className="w-full text-center text-xs font-semibold text-primary-black/45"
            >
              Invia un nuovo codice
            </button>
          </form>
        ) : null}

        {info ? <p className="mt-3 text-xs text-primary-black/55">{info}</p> : null}
        {error ? (
          <p className="mt-3 text-xs font-medium text-brand-pink">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
