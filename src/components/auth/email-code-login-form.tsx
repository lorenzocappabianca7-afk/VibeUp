"use client";

import { requestEmailCode, verifyEmailCode } from "@/lib/auth/passwordless";
import { useState, type FormEvent } from "react";

export function EmailCodeLoginForm({
  email,
  onEmailChange,
  onEntered,
  submitLabel = "Entra",
}: {
  email: string;
  onEmailChange: (value: string) => void;
  onEntered: () => void | Promise<void>;
  submitLabel?: string;
}) {
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function send(event?: FormEvent) {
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
      name: "Admin",
      purpose: "login",
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setInfo(result.message);
    setSent(true);
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await verifyEmailCode({
      email: email.trim().toLowerCase(),
      code: code.trim(),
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
    <form
      className="mt-6 space-y-4"
      onSubmit={(event) => void (sent ? confirm(event) : send(event))}
    >
      <div>
        <label className="text-xs font-bold text-primary-black/55" htmlFor="code-login-email">
          Email
        </label>
        <input
          id="code-login-email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-sm"
          required
        />
      </div>
      {sent ? (
        <div>
          <label className="text-xs font-bold text-primary-black/55" htmlFor="code-login-code">
            Codice a 6 cifre
          </label>
          <input
            id="code-login-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) =>
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            className="mt-1.5 w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-center text-xl tracking-[0.3em]"
            required
          />
        </div>
      ) : null}
      {info ? <p className="text-sm text-primary-black/55">{info}</p> : null}
      {error ? <p className="text-sm font-medium text-brand-pink">{error}</p> : null}
      <button
        type="submit"
        disabled={busy}
        className="h-12 w-full rounded-[14px] bg-paper text-sm font-semibold text-ink-inverse disabled:opacity-60"
      >
        {busy ? "Attendi…" : sent ? submitLabel : "Ricevi il codice"}
      </button>
    </form>
  );
}
