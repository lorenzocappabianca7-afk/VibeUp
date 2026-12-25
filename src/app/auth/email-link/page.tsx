"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function EmailLinkConfirm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [status, setStatus] = useState<"checking" | "ready" | "working" | "error" | "already">(
    "checking",
  );
  const [message, setMessage] = useState(
    "Tocca Entra per accedere. Il link da solo non apre l’account.",
  );

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/onboarding", { credentials: "same-origin" })
      .then((response) => {
        if (cancelled) return;
        if (response.ok) {
          setStatus("already");
          setMessage("Sei già dentro");
          return;
        }
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("ready");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function confirm() {
    if (!token || status === "working") return;
    setStatus("working");
    try {
      const response = await fetch("/api/auth/confirm-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ token }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        next?: string;
      };
      if (!response.ok) {
        const session = await fetch("/api/auth/onboarding", {
          credentials: "same-origin",
        });
        if (session.ok) {
          setStatus("already");
          setMessage("Sei già dentro");
          return;
        }
        setStatus("error");
        setMessage(
          payload.error ||
            "Questo link non è più valido. Richiedi un nuovo codice.",
        );
        return;
      }
      window.location.assign(payload.next || "/");
    } catch {
      setStatus("error");
      setMessage("Non sono riuscito a entrare. Controlla la connessione.");
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0F1115] px-6">
      <div className="w-full max-w-sm rounded-[28px] border border-white/10 bg-[#17191F] p-6 text-white">
        <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/45">
          VibeUp
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-brand)] text-[28px] font-extrabold">
          {status === "already" ? "Sei già dentro" : "Entra in VibeUp"}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/65">
          {status === "checking" ? "Controllo l’accesso…" : message}
        </p>
        {status === "already" ? (
          <Link
            href="/"
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#32B4B4] text-[16px] font-extrabold text-[#0F0F11]"
          >
            Vai all’app
          </Link>
        ) : status !== "error" && status !== "checking" ? (
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={!token || status === "working"}
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#32B4B4] text-[16px] font-extrabold text-[#0F0F11] disabled:opacity-60"
          >
            {status === "working" ? "Entro…" : "Entra"}
          </button>
        ) : status === "error" ? (
          <Link
            href="/"
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full border border-white/15 text-[15px] font-semibold"
          >
            Torna all’accesso
          </Link>
        ) : null}
      </div>
    </main>
  );
}

export default function EmailLinkPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-dvh items-center justify-center bg-[#0F1115] text-white">
          Caricamento…
        </main>
      }
    >
      <EmailLinkConfirm />
    </Suspense>
  );
}
