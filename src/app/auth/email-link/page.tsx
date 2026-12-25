"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function EmailLinkConfirm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [status, setStatus] = useState<"ready" | "working" | "error">("ready");
  const [message, setMessage] = useState(
    "Tocca Entra per accedere. Il link da solo non apre l’account.",
  );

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
          Entra in VibeUp
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-white/65">{message}</p>
        {status !== "error" ? (
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={!token || status === "working"}
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full bg-[#32B4B4] text-[16px] font-extrabold text-[#0F0F11] disabled:opacity-60"
          >
            {status === "working" ? "Entro…" : "Entra"}
          </button>
        ) : (
          <a
            href="/"
            className="mt-6 flex h-12 w-full items-center justify-center rounded-full border border-white/15 text-[15px] font-semibold"
          >
            Torna all’accesso
          </a>
        )}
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
