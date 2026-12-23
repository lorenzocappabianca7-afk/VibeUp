"use client";

import { useAppState } from "@/context/app-state-context";
import { isPlatformLive } from "@/lib/platform";
import { buildLocationHref } from "@/lib/location-href";
import { readPendingAvailabilityDraft } from "@/lib/pending-availability-draft";
import { CheckCircle2, LoaderCircle, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

function ActivateAccountContent() {
  const { activateAccountWithToken, isStorageHydrated } = useAppState();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [status, setStatus] = useState<"pending" | "ok" | "error">("pending");
  const [message, setMessage] = useState("Sto attivando il tuo account…");
  const attemptedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isStorageHydrated) return;

    queueMicrotask(() => {
      if (!token) {
        setStatus("error");
        setMessage("Link di attivazione mancante o incompleto.");
        return;
      }

      // activateAccountWithToken clears the token and recreates the callback —
      // without this guard the effect re-runs and flips success → “già usato”.
      if (attemptedTokenRef.current === token) return;
      attemptedTokenRef.current = token;

      void activateAccountWithToken(token).then((result) => {
        if (!result.ok) {
          setStatus("error");
          setMessage(result.error);
          return;
        }

        setStatus("ok");
        setMessage("Account attivato. Grazie per aver confermato la tua email.");
        const pending = readPendingAvailabilityDraft();
        if (pending?.locationId) {
          const href = `${buildLocationHref(pending.locationId, {
            guestCount: pending.guestCount,
            dates: pending.date ? [pending.date] : [],
            dateFrom: pending.date || null,
          })}&resume=1`;
          router.replace(href.startsWith("/") ? href : "/");
        }
      });
    });
  }, [activateAccountWithToken, isStorageHydrated, router, token]);

  const live = isPlatformLive();

  return (
    <div
      className={
        live
          ? "mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center bg-platform-bg px-4 py-12 text-center"
          : "mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center px-4 py-12 text-center"
      }
    >
      <span
        className={
          live
            ? "mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-platform-surface"
            : "mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-black/[0.04]"
        }
      >
        {status === "pending" && (
          <LoaderCircle
            className={
              live
                ? "h-7 w-7 animate-spin text-platform-teal"
                : "h-7 w-7 animate-spin text-brand-teal"
            }
          />
        )}
        {status === "ok" && (
          <CheckCircle2
            className={live ? "h-7 w-7 text-platform-teal" : "h-7 w-7 text-brand-teal"}
          />
        )}
        {status === "error" && (
          <XCircle
            className={live ? "h-7 w-7 text-platform-pink" : "h-7 w-7 text-brand-pink"}
          />
        )}
      </span>
      <h1
        className={
          live
            ? "font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-tight text-platform-text"
            : "text-2xl font-bold text-primary-black"
        }
      >
        {status === "ok"
          ? "Email confermata"
          : status === "error"
            ? "Attivazione non riuscita"
            : "Attivazione account"}
      </h1>
      <p
        className={
          live
            ? "mt-2 text-[14px] leading-relaxed text-platform-text-secondary"
            : "mt-2 text-sm leading-relaxed text-primary-black/60"
        }
      >
        {message}
      </p>
      <Link
        href="/"
        className={
          live
            ? "mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-platform-pink px-5 font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-platform-bg"
            : "mt-6 inline-flex rounded-2xl bg-paper px-5 py-3 text-sm font-semibold text-ink-inverse"
        }
      >
        Torna a VibeUp
      </Link>
    </div>
  );
}

export default function ActivateAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70dvh] items-center justify-center text-sm text-primary-black/50">
          Caricamento…
        </div>
      }
    >
      <ActivateAccountContent />
    </Suspense>
  );
}
