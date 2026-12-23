"use client";

import { isPlatformLive } from "@/lib/platform";
import Link from "next/link";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[VibeUp]", error);
  }, [error]);

  if (!isPlatformLive()) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <h1 className="text-xl font-bold text-primary-black">
          Qualcosa è andato storto
        </h1>
        <p className="text-sm text-primary-black/60">
          Controlla la connessione e riprova. Se il problema continua, ricarica
          l&apos;app.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-2xl bg-brand-teal px-5 py-3 text-sm font-semibold text-ink-inverse"
        >
          Riprova
        </button>
        <Link
          href="/"
          className="text-sm font-medium text-brand-teal"
        >
          Torna alla home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 bg-platform-bg px-6 text-center">
      <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-tight text-platform-text">
        Qualcosa è andato storto
      </h1>
      <p className="text-[14px] text-platform-text-secondary">
        Controlla la connessione e riprova. Se il problema continua, ricarica
        l&apos;app.
      </p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-platform-pink px-5 font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-platform-bg"
      >
        Riprova
      </button>
      <Link
        href="/"
        className="text-[14px] font-semibold text-platform-teal"
      >
        Torna alla home
      </Link>
    </div>
  );
}
