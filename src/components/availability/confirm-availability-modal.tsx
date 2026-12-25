"use client";

import { useAppState } from "@/context/app-state-context";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import {
  confirmationDeadlineCountdownLabel,
  formatConfirmationDeadlineIt,
} from "@/lib/availability/confirmation-deadline";
import { notifyAvailabilityUpdate } from "@/lib/browser-notifications";
import { normalizeUserSettings } from "@/types/user-settings";
import { ONLINE_PAYMENTS_ENABLED } from "@/lib/payments/online-payments";
import { formatCurrency, formatDate } from "@/lib/utils";
import { CalendarCheck2, MapPin, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export function ConfirmAvailabilityModal() {
  const { setTab } = useTabNavigation();
  const { currentUser } = useAppState();
  const {
    pendingUserConfirms,
    confirmAvailabilityRequest,
    confirmProposedAvailability,
    rejectProposedAvailability,
    snoozeAvailabilityConfirm,
  } = useAvailabilityRequests();
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const request = pendingUserConfirms[0] ?? null;
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const isProposal =
    request?.status === "pending_user_review_proposal";
  const isDepositResume =
    request?.status === "pending_deposit_payment";

  const proposedSlots = useMemo(() => {
    if (!request) return [];
    const slots = request.managerProposedDates ?? [];
    if (slots.length > 0) return slots;
    return [
      {
        date: request.eventPayload.date,
        time: request.eventPayload.time,
        endTime: request.eventPayload.endTime,
      },
    ];
  }, [request]);

  const hasProposedPrice =
    typeof request?.managerProposedPrice === "number" &&
    request.managerProposedPrice !== request.eventPayload.totalCost;

  const [selectedSlotKey, setSelectedSlotKey] = useState<string>("");
  const [acceptProposedPrice, setAcceptProposedPrice] = useState(true);

  useEffect(() => {
    if (!request || !isProposal) return;
    const first = proposedSlots[0];
    if (!first) return;
    queueMicrotask(() => {
      setSelectedSlotKey(slotKey(first.date, first.time, first.endTime, 0));
      setAcceptProposedPrice(hasProposedPrice);
    });
  }, [request?.id, isProposal, proposedSlots, hasProposedPrice, request]);

  useEffect(() => {
    if (!request) return;
    if (notifiedIdsRef.current.has(request.id)) return;
    notifiedIdsRef.current.add(request.id);
    const pushEnabled = normalizeUserSettings(currentUser.settings)
      .notifications.pushEnabled;
    const countdown =
      confirmationDeadlineCountdownLabel(request.confirmationDeadline) ??
      "3 giorni";
    notifyAvailabilityUpdate({
      pushEnabled,
      title: isProposal
        ? "Proposta da confermare"
        : "Richiesta accettata — conferma ora",
      body: `Hai tempo fino a ${
        formatConfirmationDeadlineIt(request.confirmationDeadline) ?? "la scadenza"
      } (${countdown}) per confermare${
        ONLINE_PAYMENTS_ENABLED ? " e pagare la caparra" : ""
      }.`,
      tag: `vibeup-confirm-${request.id}`,
      onlyWhenHidden: false,
    });
  }, [request, isProposal, currentUser.settings]);

  useBodyScrollLock(Boolean(request));

  if (!request) return null;

  const payload = request.eventPayload;
  const isServiceRequest = payload.requestKind === "service";
  const busy = submittingId === request.id;
  const deadlineLabel = formatConfirmationDeadlineIt(
    request.confirmationDeadline,
  );
  const countdownLabel = confirmationDeadlineCountdownLabel(
    request.confirmationDeadline,
  );

  function handleConfirmDirect() {
    if (busy) return;
    setError(null);
    setSubmittingId(request.id);
    void confirmAvailabilityRequest(request.id).then((result) => {
      if (!result.ok) {
        setError(result.error);
        setSubmittingId(null);
        return;
      }
      if ("checkoutUrl" in result && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      setTab("events");
      setSubmittingId(null);
    });
  }

  function handleConfirmProposal() {
    if (busy) return;
    const index = proposedSlots.findIndex((slot, i) =>
      slotKey(slot.date, slot.time, slot.endTime, i) === selectedSlotKey,
    );
    const slot = proposedSlots[index] ?? proposedSlots[0];
    if (!slot?.date) return;

    const selectedPrice =
      hasProposedPrice && acceptProposedPrice
        ? request.managerProposedPrice
        : hasProposedPrice
          ? payload.totalCost
          : null;

    setError(null);
    setSubmittingId(request.id);
    void confirmProposedAvailability(request.id, {
      selectedDate: slot.date,
      selectedPrice,
    }).then((result) => {
      if (!result.ok) {
        setError(result.error);
        setSubmittingId(null);
        return;
      }
      if ("checkoutUrl" in result && result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }
      setTab("events");
      setSubmittingId(null);
    });
  }

  function handleRejectProposal() {
    if (busy) return;
    setSubmittingId(request.id);
    void rejectProposedAvailability(request.id).then((result) => {
      if (!result.ok) {
        setSubmittingId(null);
      }
    });
  }

  if (isProposal) {
    const chosenIndex = Math.max(
      0,
      proposedSlots.findIndex(
        (slot, i) =>
          slotKey(slot.date, slot.time, slot.endTime, i) === selectedSlotKey,
      ),
    );
    const chosen = proposedSlots[chosenIndex] ?? proposedSlots[0];
    const displayTotal =
      hasProposedPrice && acceptProposedPrice
        ? request.managerProposedPrice!
        : payload.totalCost;

    return (
      <div
        className="vibe-overlay-enter fixed inset-0 z-[85] flex items-end justify-center p-4 sm:items-center"
        data-overlay-open="true"
      >
        <div className="absolute inset-0 bg-black/60" aria-hidden />
        <div
          className="vibe-sheet-enter relative flex max-h-[min(92dvh,calc(100dvh-env(safe-area-inset-bottom,0px)-12px))] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-surface shadow-xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-proposal-title"
        >
          <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-3">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal">
            <CalendarCheck2 className="h-6 w-6" aria-hidden />
          </div>
          <h2
            id="confirm-proposal-title"
            className="text-center text-lg font-bold text-primary-black"
          >
            Proposta del gestore
          </h2>
          <p className="mt-2 text-center text-sm text-primary-black/60">
            Il gestore di{" "}
            <span className="font-semibold text-primary-black">
              {request.locationName}
            </span>{" "}
            ha proposto alternative. Scegli un&apos;opzione o rifiuta.
          </p>
          {deadlineLabel ? (
            <p className="mt-3 rounded-2xl bg-brand-teal/10 px-3 py-2 text-center text-xs font-semibold text-primary-black">
              {ONLINE_PAYMENTS_ENABLED
                ? "Conferma e paga la caparra online"
                : "Conferma"}{" "}
              entro {deadlineLabel}
              {countdownLabel ? ` · ${countdownLabel}` : ""}. Dopo la scadenza lo
              slot viene liberato.
            </p>
          ) : null}

          <div className="mt-4 space-y-2 rounded-2xl border border-primary-black/8 bg-primary-black/[0.02] p-3 text-sm">
            <p className="font-semibold text-primary-black">{payload.title}</p>
            <p className="flex items-center gap-1.5 text-primary-black/60">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {payload.locationName}
            </p>
            <p className="flex items-center gap-1.5 text-primary-black/60">
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {payload.guestCount} invitati · Totale{" "}
              {formatCurrency(displayTotal)}
            </p>
          </div>

          <fieldset className="mt-4 space-y-2">
            <legend className="text-sm font-semibold text-primary-black">
              Date proposte
            </legend>
            {proposedSlots.map((slot, index) => {
              const key = slotKey(slot.date, slot.time, slot.endTime, index);
              const timeLabel =
                slot.time && slot.endTime
                  ? `${slot.time}–${slot.endTime}`
                  : slot.time || payload.time;
              return (
                <label
                  key={key}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 text-sm ${
                    selectedSlotKey === key
                      ? "border-brand-teal bg-brand-teal/10"
                      : "border-primary-black/10 bg-surface"
                  }`}
                >
                  <input
                    type="radio"
                    name="proposed-slot"
                    className="mt-1"
                    checked={selectedSlotKey === key}
                    onChange={() => setSelectedSlotKey(key)}
                  />
                  <span>
                    <span className="font-semibold text-primary-black">
                      {formatDate(slot.date)}
                    </span>
                    <span className="mt-0.5 block text-primary-black/60">
                      {timeLabel}
                      {slot.note ? ` · ${slot.note}` : ""}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          {hasProposedPrice ? (
            <fieldset className="mt-4 space-y-2">
              <legend className="text-sm font-semibold text-primary-black">
                Prezzo
              </legend>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 text-sm ${
                  acceptProposedPrice
                    ? "border-brand-teal bg-brand-teal/10"
                    : "border-primary-black/10"
                }`}
              >
                <input
                  type="radio"
                  name="proposed-price"
                  className="mt-1"
                  checked={acceptProposedPrice}
                  onChange={() => setAcceptProposedPrice(true)}
                />
                <span>
                  <span className="font-semibold text-primary-black">
                    Accetta prezzo proposto
                  </span>
                  <span className="mt-0.5 block text-primary-black/60">
                    {formatCurrency(request.managerProposedPrice!)}
                  </span>
                </span>
              </label>
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 text-sm ${
                  !acceptProposedPrice
                    ? "border-brand-teal bg-brand-teal/10"
                    : "border-primary-black/10"
                }`}
              >
                <input
                  type="radio"
                  name="proposed-price"
                  className="mt-1"
                  checked={!acceptProposedPrice}
                  onChange={() => setAcceptProposedPrice(false)}
                />
                <span>
                  <span className="font-semibold text-primary-black">
                    Mantieni prezzo originale
                  </span>
                  <span className="mt-0.5 block text-primary-black/60">
                    {formatCurrency(payload.totalCost)}
                  </span>
                </span>
              </label>
            </fieldset>
          ) : null}

          {chosen ? (
            <p className="mt-3 text-center text-xs text-primary-black/50">
              Opzione selezionata: {formatDate(chosen.date)}
              {hasProposedPrice
                ? ` · ${formatCurrency(displayTotal)}`
                : ""}
            </p>
          ) : null}

          </div>
          <div
            className="shrink-0 border-t border-primary-black/8 bg-surface px-5 pt-3"
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom, 0px))",
            }}
          >
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy || !chosen?.date}
              onClick={handleConfirmProposal}
              className="w-full whitespace-nowrap rounded-2xl bg-brand-teal px-5 py-3 text-sm font-bold text-primary-black disabled:opacity-60"
            >
              {busy
                ? ONLINE_PAYMENTS_ENABLED
                  ? "Reindirizzo al pagamento…"
                  : "Conferma in corso…"
                : "Accetta la proposta"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRejectProposal}
              className="w-full whitespace-nowrap rounded-2xl border border-primary-black/12 px-5 py-3 text-sm font-semibold text-primary-black/70 disabled:opacity-60"
            >
              Rifiuta la proposta
            </button>
          </div>
          {error ? (
            <p className="mt-2 text-center text-xs font-medium text-red-600">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => snoozeAvailabilityConfirm(request.id)}
            className="mt-2 w-full py-2 text-center text-sm font-medium text-primary-black/45"
          >
            Non ora
          </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="vibe-overlay-enter fixed inset-0 z-[85] flex items-end justify-center p-4 sm:items-center"
      data-overlay-open="true"
    >
      <div className="absolute inset-0 bg-black/60" aria-hidden />
      <div
        className="vibe-sheet-enter relative w-full max-w-md rounded-3xl bg-surface p-5 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-availability-title"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal">
          <CalendarCheck2 className="h-6 w-6" aria-hidden />
        </div>
        <h2
          id="confirm-availability-title"
          className="text-center text-lg font-bold text-primary-black"
        >
          {isServiceRequest
            ? "Conferma servizio"
            : isDepositResume && ONLINE_PAYMENTS_ENABLED
              ? "Completa il pagamento della caparra"
              : "Conferma creazione evento"}
        </h2>
        <p className="mt-2 text-center text-sm text-primary-black/60">
          {isServiceRequest ? (
            <>
              <span className="font-semibold text-primary-black">
                {request.locationName}
              </span>{" "}
              ha accettato. Confermi di aggiungere il servizio all&apos;evento?
            </>
          ) : isDepositResume && ONLINE_PAYMENTS_ENABLED ? (
            <>
              Il pagamento della caparra per{" "}
              <span className="font-semibold text-primary-black">
                {request.locationName}
              </span>{" "}
              non è ancora completato. Continua per confermare l&apos;evento.
            </>
          ) : (
            <>
              Il gestore di{" "}
              <span className="font-semibold text-primary-black">
                {request.locationName}
              </span>{" "}
              ha accettato la tua richiesta. Confermi di voler creare
              l&apos;evento nei tuoi eventi?
            </>
          )}
        </p>
        {deadlineLabel ? (
            <p className="mt-3 rounded-2xl bg-brand-teal/10 px-3 py-2 text-center text-xs font-semibold text-primary-black">
              {ONLINE_PAYMENTS_ENABLED
                ? "Conferma e paga la caparra online"
                : "Conferma"}{" "}
              entro {deadlineLabel}
              {countdownLabel ? ` · ${countdownLabel}` : ""}. Dopo la scadenza lo
              slot viene liberato.
            </p>
        ) : null}

        <div className="mt-4 space-y-2 rounded-2xl border border-primary-black/8 bg-primary-black/[0.02] p-3 text-sm">
          <p className="font-semibold text-primary-black">{payload.title}</p>
          <p className="flex items-center gap-1.5 text-primary-black/60">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {payload.locationName} · {formatDate(payload.date)} · {payload.time}
            –{payload.endTime}
          </p>
          <p className="flex items-center gap-1.5 text-primary-black/60">
            <Users className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {payload.guestCount} invitati · Totale{" "}
            {formatCurrency(payload.totalCost)}
          </p>
        </div>

        {!isServiceRequest && ONLINE_PAYMENTS_ENABLED ? (
          <p className="mt-3 text-center text-xs text-primary-black/55">
            Verrai reindirizzato a Stripe per pagare la caparra (30% + fee). Alla
            conferma del pagamento l&apos;evento viene creato automaticamente.
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => snoozeAvailabilityConfirm(request.id)}
            className="flex-1 rounded-2xl border border-primary-black/12 px-4 py-3 text-sm font-semibold text-primary-black/70"
          >
            Non ora
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirmDirect}
            className="flex-1 rounded-2xl bg-brand-teal px-4 py-3 text-sm font-bold text-primary-black disabled:opacity-60"
          >
            {busy
              ? ONLINE_PAYMENTS_ENABLED
                ? "Reindirizzo al pagamento…"
                : "Conferma in corso…"
              : isServiceRequest
                ? "Conferma servizio"
                : ONLINE_PAYMENTS_ENABLED
                  ? "Paga caparra e crea evento"
                  : "Conferma e crea evento"}
          </button>
        </div>
        {error ? (
          <p className="mt-2 text-center text-xs font-medium text-red-600">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function slotKey(
  date: string,
  time?: string,
  endTime?: string,
  index = 0,
) {
  return `${date}|${time ?? ""}|${endTime ?? ""}|${index}`;
}
