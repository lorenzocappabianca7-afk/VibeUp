"use client";

import { ManagerRequestCard } from "@/components/availability/manager-request-card";
import type { AvailabilityRequest } from "@/types/availability-request";
import { useState } from "react";

export function ManagerTokenReply({
  token,
  request,
}: {
  token: string;
  request: AvailabilityRequest;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function submit(
    action: "accept" | "decline" | "propose",
    body: Record<string, unknown> = {},
  ) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/bookings/requests/respond/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...body }),
        },
      );
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(
          typeof payload?.error === "string"
            ? payload.error
            : "Invio non riuscito. Riprova.",
        );
        setBusy(false);
        return;
      }
      setDone(
        action === "accept"
          ? "Hai accettato la richiesta. Avviseremo l’organizzatore."
          : action === "decline"
            ? "Hai rifiutato la richiesta."
            : "Proposta inviata. La controlliamo e poi avvisiamo l’organizzatore.",
      );
    } catch {
      setError("Connessione non disponibile.");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <div className="rounded-[22px] border border-platform-border bg-platform-surface p-5 text-center">
        <p className="font-[family-name:var(--font-brand)] text-[18px] font-extrabold text-platform-text">
          Risposta inviata
        </p>
        <p className="mt-2 text-[14px] text-platform-text-secondary">{done}</p>
      </div>
    );
  }

  return (
    <ManagerRequestCard
      request={request}
      others={[]}
      blockedDates={[]}
      expanded
      busy={busy}
      error={error}
      canRespond
      onAccept={() => void submit("accept")}
      onDecline={() => void submit("decline")}
      onWrite={() => undefined}
      onPropose={(input) =>
        void submit("propose", {
          managerNote: input.note,
          proposedDates: [
            {
              date: input.date,
              time: input.time,
              endTime: input.endTime,
              note: input.note,
            },
          ],
        })
      }
    />
  );
}
