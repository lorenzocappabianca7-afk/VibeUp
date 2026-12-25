"use client";

import {
  ManagerAppHeader,
  useManagerVenue,
} from "@/components/manager/manager-app-header";
import { PlatformButton } from "@/components/platform/button";
import { PlatformSheet } from "@/components/platform/sheet";
import { useAvailabilityRequests } from "@/context/availability-request-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { replaceHomeHref } from "@/lib/home-navigation";
import { managerVenueEventsForDisplay } from "@/lib/manager-venue-events";
import { CalendarCheck, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const WEEKDAYS = ["L", "M", "M", "G", "V", "S", "D"];

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthLabel(date: Date) {
  const label = new Intl.DateTimeFormat("it-IT", {
    month: "long",
    year: "numeric",
  }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function dayHeading(iso: string) {
  return new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(new Date(`${iso}T12:00:00`))
    .toUpperCase();
}

type FeedState = { url: string; copiedAt: string | null } | null;
type GoogleState = {
  connected: boolean;
  needsReconnect: boolean;
  updatedAt: string | null;
};
type ConnectStep = "intro" | "google" | "apple" | "manage";

function googleUpdatedLabel(iso: string | null) {
  if (!iso) return "aggiornamento in corso";
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "aggiornato ora";
  if (minutes === 1) return "aggiornato 1 min fa";
  return `aggiornato ${minutes} min fa`;
}

export function PlatformManagerCalendarScreen({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const { venueName, listingId } = useManagerVenue();
  const { managedRequests } = useAvailabilityRequests();
  const { setTab } = useTabNavigation();
  const events = useMemo(
    () =>
      managerVenueEventsForDisplay(managedRequests).filter(
        (event) => event.status !== "cancelled",
      ),
    [managedRequests],
  );
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => toIso(new Date()));
  const [blocked, setBlocked] = useState<
    Array<{ listingId: string; date: string; reason: string | null }>
  >([]);
  const [feed, setFeed] = useState<FeedState>(null);
  const [google, setGoogle] = useState<GoogleState>({
    connected: false,
    needsReconnect: false,
    updatedAt: null,
  });
  const [googleBusy, setGoogleBusy] = useState<Array<{ listingId: string; date: string }>>([]);
  const [blockOpen, setBlockOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [connectStep, setConnectStep] = useState<ConnectStep>("intro");
  const [blockDates, setBlockDates] = useState<string[]>([]);
  const [blockReason, setBlockReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const backgroundSync = useRef(false);

  function googleSyncIsStale(updatedAt: string | null) {
    if (!updatedAt) return true;
    const syncedAt = new Date(updatedAt).getTime();
    return !Number.isFinite(syncedAt) || Date.now() - syncedAt > 5 * 60_000;
  }

  async function syncGoogleInBackground(current: GoogleState) {
    if (!current.connected || backgroundSync.current || !googleSyncIsStale(current.updatedAt)) {
      return;
    }
    backgroundSync.current = true;
    try {
      const response = await fetch("/api/manager/calendar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, action: "sync-google" }),
      });
      const payload = (await response.json().catch(() => null)) as {
        google?: GoogleState;
        googleBusy?: Array<{ listingId: string; date: string }>;
      } | null;
      if (!response.ok || !payload) return;
      if (payload.google) setGoogle(payload.google);
      if (payload.googleBusy) setGoogleBusy(payload.googleBusy);
      if (payload.google?.updatedAt) setNotice(null);
    } finally {
      backgroundSync.current = false;
    }
  }

  async function loadCalendar() {
    const query = listingId ? `?listingId=${encodeURIComponent(listingId)}` : "";
    const response = await fetch(`/api/manager/calendar${query}`, { credentials: "same-origin" });
    if (!response.ok) return;
    const payload = (await response.json().catch(() => null)) as {
      blocked?: Array<{ listingId: string; date: string; reason: string | null }>;
      feed?: FeedState;
      google?: GoogleState;
      googleBusy?: Array<{ listingId: string; date: string }>;
    } | null;
    setBlocked(payload?.blocked ?? []);
    setFeed(payload?.feed ?? null);
    setGoogle(payload?.google ?? { connected: false, needsReconnect: false, updatedAt: null });
    setGoogleBusy(payload?.googleBusy ?? []);
    if (payload?.google?.connected) {
      setError((current) =>
        current === "Collegamento a Google Calendar non riuscito. Riprova."
          ? null
          : current,
      );
      if (payload.google.updatedAt) setNotice(null);
    }
    return payload?.google ?? null;
  }

  useEffect(() => {
    void loadCalendar().then((googleState) => {
      if (googleState) void syncGoogleInBackground(googleState);
    });
  }, [listingId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const result = params.get("calendar");
    if (!result) return;
    if (result === "error") {
      setError("Collegamento a Google Calendar non riuscito. Riprova.");
    } else if (result === "syncing") {
      setNotice("Collegato, aggiornamento in corso");
    }
    params.delete("calendar");
    const query = params.toString();
    replaceHomeHref(query ? `/?${query}` : "/?tab=calendar");
  }, []);

  const blockedSet = useMemo(
    () =>
      new Set(
        blocked
          .filter((item) => !listingId || item.listingId === listingId)
          .map((item) => item.date),
      ),
    [blocked, listingId],
  );
  const first = startOfMonth(month);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const dayEvents = events.filter((event) => event.date === selected);
  const selectedBlocked = blocked.find((item) => item.date === selected);
  const googleBusySet = useMemo(
    () =>
      new Set(
        googleBusy
          .filter((item) => !listingId || item.listingId === listingId)
          .map((item) => item.date),
      ),
    [googleBusy, listingId],
  );
  const selectedGoogleBusy = googleBusySet.has(selected);

  function dayMark(iso: string) {
    if (blockedSet.has(iso)) return "busy";
    if (events.some((event) => event.date === iso && event.status === "confirmed")) {
      return "confirmed";
    }
    if (googleBusySet.has(iso)) return "busy";
    if (events.some((event) => event.date === iso && event.status === "awaiting_guest")) {
      return "waiting";
    }
    if (events.some((event) => event.date === iso && event.status === "pending")) {
      return "pending";
    }
    return null;
  }

  async function postAction(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/manager/calendar", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, ...body }),
    });
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      feed?: FeedState;
      blocked?: Array<{ date: string; reason: string | null }>;
    } | null;
    setBusy(false);
    if (!response.ok) {
      setError(payload?.error ?? "Operazione non riuscita.");
      return null;
    }
    if (payload?.feed) setFeed(payload.feed);
    await loadCalendar();
    return payload;
  }

  async function copyLink() {
    if (!feed?.url) return;
    try {
      await navigator.clipboard.writeText(feed.url);
    } catch {
      /* Clipboard can be blocked; still mark as copied after the manager sees the link. */
    }
    await postAction({ action: "copy" });
    setCopied(true);
  }

  useEffect(() => {
    function openConnect() {
      if (google.needsReconnect) {
        window.location.href = `/api/calendar/google/start${listingId ? `?listingId=${encodeURIComponent(listingId)}` : ""}`;
        return;
      }
      setConnectStep(google.connected ? "manage" : "intro");
      setConnectOpen(true);
    }
    window.addEventListener("vibeup-open-calendar-connect", openConnect);
    return () => window.removeEventListener("vibeup-open-calendar-connect", openConnect);
  }, [google.connected, google.needsReconnect, listingId]);

  function openRequest(requestId: string) {
    sessionStorage.setItem("vibeup-open-request", requestId);
    window.dispatchEvent(new Event("vibeup-open-request"));
    setTab("notifications");
  }

  return (
    <div className="flex flex-col gap-3.5 px-1 pb-8 text-platform-text">
      {embedded ? null : <ManagerAppHeader />}

      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="text-[14px] text-platform-text-secondary">{venueName}</p>
          <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-[-0.6px]">
            Calendario
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setBlockDates(selected ? [selected] : []);
            setBlockReason("");
            setBlockOpen(true);
          }}
          className="h-9 rounded-full border border-platform-border px-3 text-[13px] font-semibold"
        >
          + Blocca data
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          if (google.needsReconnect) {
            window.location.href = `/api/calendar/google/start${listingId ? `?listingId=${encodeURIComponent(listingId)}` : ""}`;
            return;
          }
          setConnectStep(google.connected ? "manage" : "intro");
          setConnectOpen(true);
        }}
        className="flex items-center gap-2.5 rounded-[14px] border border-platform-teal-border bg-platform-teal-muted px-3 py-2.5 text-left text-[13px] text-platform-text-secondary"
      >
        {google.connected || feed?.copiedAt ? (
          <Check className="h-4 w-4 text-platform-teal" strokeWidth={2.4} aria-hidden />
        ) : (
          <CalendarCheck className="h-4 w-4 text-platform-teal" strokeWidth={2.2} aria-hidden />
        )}
        <span className="flex-1">
          <b className="block text-platform-text">
            {google.needsReconnect
              ? "Ricollega Google Calendar"
              : google.connected
                ? "Google Calendar collegato"
                : feed?.copiedAt
                  ? "Calendario collegato"
                  : "Collega il calendario"}
          </b>
          <span className="block text-[12px] text-platform-text-secondary">
            {google.needsReconnect
              ? "L’accesso a Google è scaduto. Tocca per ricollegare."
              : google.connected
                ? googleUpdatedLabel(google.updatedAt)
                : feed?.copiedAt
                  ? "Le feste confermate si aggiornano da sole."
                  : "Google, Apple o Outlook: le feste confermate compaiono da sole."}
          </span>
        </span>
        <span className="font-semibold text-platform-teal">
          {google.needsReconnect ? "Ricollega" : "Gestisci"}
        </span>
      </button>
      {error && !blockOpen && !connectOpen ? (
        <p className="text-[13px] font-semibold text-platform-pink">{error}</p>
      ) : null}
      {notice && !error && !blockOpen && !connectOpen ? (
        <p className="text-[13px] font-semibold text-platform-teal">{notice}</p>
      ) : null}

      <div className="rounded-[22px] border border-platform-border bg-platform-surface px-2.5 pb-2.5 pt-3.5">
        <div className="mb-2 flex items-center justify-between px-1.5">
          <button
            type="button"
            aria-label="Mese precedente"
            onClick={() =>
              setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-platform-border"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
            {monthLabel(month)}
          </p>
          <button
            type="button"
            aria-label="Mese successivo"
            onClick={() =>
              setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))
            }
            className="flex h-9 w-9 items-center justify-center rounded-full border border-platform-border"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-7 text-center text-[11.5px] font-semibold text-platform-text-tertiary">
          {WEEKDAYS.map((day, index) => (
            <span key={`${day}-${index}`}>{day}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-y-0.5">
          {Array.from({ length: offset }, (_, index) => (
            <span key={`empty-${index}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const iso = toIso(new Date(month.getFullYear(), month.getMonth(), index + 1));
            const mark = dayMark(iso);
            const isSelected = selected === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelected(iso)}
                className={`flex h-10 flex-col items-center justify-center gap-0.5 rounded-[12px] text-[14px] ${
                  isSelected
                    ? "bg-platform-text font-extrabold text-platform-bg"
                    : mark === "busy"
                      ? "text-platform-text-tertiary line-through"
                      : "font-medium text-platform-text"
                }`}
              >
                {index + 1}
                <span
                  className="h-[5px] w-[5px] rounded-full"
                  style={{
                    background:
                      mark === "pending"
                        ? isSelected
                          ? "#E0407F"
                          : "#F091B2"
                        : mark === "confirmed"
                          ? "#3ECFCF"
                          : mark === "waiting"
                            ? "#E0B15A"
                            : mark === "busy"
                              ? "#8A8D95"
                              : "transparent",
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-1 flex flex-wrap justify-center gap-x-3.5 gap-y-1 pt-1 text-[11.5px] text-platform-text-secondary">
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-platform-pink" />
            Da rispondere
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-[#E0B15A]" />
            In attesa
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-platform-teal" />
            Confermata
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[7px] w-[7px] rounded-full bg-platform-text-tertiary" />
            Occupato
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-[11px] font-bold tracking-[1px] text-platform-text-tertiary">
          {dayHeading(selected)}
        </p>
        {selectedBlocked ? (
          <div className="rounded-[18px] border border-platform-border bg-platform-surface px-3.5 py-3">
            <p className="font-semibold">Data bloccata</p>
            <p className="text-[12.5px] text-platform-text-secondary">
              {selectedBlocked.reason || "Non richiedibile dai ragazzi."}
            </p>
            <button
              type="button"
              className="mt-2 text-[13px] font-semibold text-platform-teal"
              onClick={() => void postAction({ action: "unblock", dates: [selected] })}
            >
              Sblocca
            </button>
          </div>
        ) : null}
        {selectedGoogleBusy && !selectedBlocked ? (
          <div className="rounded-[18px] border border-platform-border bg-platform-surface px-3.5 py-3">
            <p className="font-semibold">Occupato (Google)</p>
            <p className="text-[12.5px] text-platform-text-secondary">
              Questa data risulta occupata sul calendario Google. I ragazzi non possono richiederla.
            </p>
          </div>
        ) : null}
        {dayEvents.length === 0 && !selectedBlocked && !selectedGoogleBusy ? (
          <p className="rounded-[18px] border border-platform-border bg-platform-surface px-3.5 py-4 text-[13px] text-platform-text-secondary">
            Nessuna festa in questo giorno.
          </p>
        ) : (
          dayEvents.map((event) => (
            <button
              key={event.id}
              type="button"
              onClick={() => openRequest(event.id)}
              className="flex items-center gap-3 rounded-[18px] border border-platform-border bg-platform-surface px-3.5 py-3 text-left"
            >
              <span
                className="w-1 self-stretch rounded"
                style={{
                  background:
                    event.status === "pending"
                      ? "#F091B2"
                      : event.status === "awaiting_guest"
                        ? "#E0B15A"
                        : event.status === "confirmed"
                          ? "#3ECFCF"
                          : "#8A8D95",
                }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{event.title}</span>
                <span className="block text-[12.5px] text-platform-text-secondary">
                  {event.startTime} – {event.endTime} · {event.guestCount} ospiti
                </span>
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${
                  event.status === "pending"
                    ? "bg-platform-pink text-platform-bg"
                    : "border border-platform-border text-platform-text"
                }`}
              >
                {event.status === "pending" ? "Rispondi" : "Apri"}
              </span>
            </button>
          ))
        )}
      </div>

      <PlatformSheet
        open={blockOpen}
        title="Blocca data"
        onClose={() => setBlockOpen(false)}
        footer={
          <PlatformButton
            disabled={busy || blockDates.length === 0}
            className="h-12 w-full"
            onClick={() =>
              void postAction({
                action: "block",
                dates: blockDates,
                reason: blockReason,
              }).then((result) => {
                if (result) setBlockOpen(false);
              })
            }
          >
            Blocca {blockDates.length > 1 ? `${blockDates.length} date` : "la data"}
          </PlatformButton>
        }
      >
        <p className="mb-3 text-[14px] text-platform-text-secondary">
          Le date bloccate non si possono più richiedere.
        </p>
        <div className="mb-3 grid grid-cols-7 gap-1">
          {Array.from({ length: daysInMonth }, (_, index) => {
            const iso = toIso(new Date(month.getFullYear(), month.getMonth(), index + 1));
            const active = blockDates.includes(iso);
            return (
              <button
                key={iso}
                type="button"
                onClick={() =>
                  setBlockDates((current) =>
                    current.includes(iso)
                      ? current.filter((item) => item !== iso)
                      : [...current, iso],
                  )
                }
                className={`h-10 rounded-[12px] text-[13px] ${
                  active
                    ? "bg-platform-text font-bold text-platform-bg"
                    : "border border-platform-border"
                }`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>
        <label className="text-[13px] text-platform-text-secondary">
          Motivo facoltativo
          <input
            value={blockReason}
            onChange={(event) => setBlockReason(event.target.value)}
            className="mt-1 h-11 w-full rounded-[14px] border border-platform-border bg-platform-bg px-3 text-platform-text"
          />
        </label>
        {error ? <p className="mt-2 text-[13px] font-semibold text-platform-pink">{error}</p> : null}
      </PlatformSheet>

      {error && !blockOpen ? (
        <p className="text-[13px] font-semibold text-platform-pink">{error}</p>
      ) : null}

      <PlatformSheet
        open={connectOpen}
        title={
          connectStep === "google"
            ? "Google Calendar"
            : connectStep === "apple"
              ? "Apple o Outlook"
              : connectStep === "manage"
                ? "Gestisci Google Calendar"
                : "Collega il tuo calendario"
        }
        onClose={() => setConnectOpen(false)}
      >
          {connectStep === "manage" ? (
            <>
              <p className="text-[14px] leading-snug text-platform-text-secondary">
                Usiamo sempre il calendario principale del tuo account Google. Le feste confermate si aggiornano da sole.
              </p>
              <PlatformButton
                disabled={busy}
                onClick={() => {
                  void postAction({ action: "sync-google" });
                }}
              >
                Aggiorna ora
              </PlatformButton>
              <PlatformButton
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  void postAction({ action: "disconnect-google" }).then(() => {
                    setGoogle({ connected: false, needsReconnect: false, updatedAt: null });
                    setGoogleBusy([]);
                    setConnectOpen(false);
                  });
                }}
              >
                Scollega Google Calendar
              </PlatformButton>
            </>
          ) : null}
          {connectStep === "intro" ? (
          <div className="flex flex-col gap-4">
            <p className="text-[14.5px] leading-[1.45] text-platform-text-secondary">
              Così le feste confermate su VibeUp compaiono nel calendario del telefono.
            </p>
            <ol className="flex flex-col gap-3 text-[14.5px] leading-[1.4]">
              <li>
                <b>1.</b> Le feste confermate hanno titolo, orario e numero di ospiti.
              </li>
              <li>
                <b>2.</b> Il link è privato: non contiene telefono né email del ragazzo.
              </li>
              <li>
                <b>3.</b> Puoi rigenerarlo quando vuoi: il link vecchio smette di funzionare.
              </li>
            </ol>
            <PlatformButton
              className="h-[54px] w-full"
              onClick={() => {
                window.location.href = `/api/calendar/google/start${listingId ? `?listingId=${encodeURIComponent(listingId)}` : ""}`;
              }}
            >
              Collega Google Calendar
            </PlatformButton>
            <PlatformButton
              variant="secondary"
              className="h-[46px] w-full"
              onClick={() => setConnectStep("apple")}
            >
              Uso Apple o Outlook
            </PlatformButton>
            <button
              type="button"
              onClick={() => setConnectOpen(false)}
              className="text-[13.5px] font-semibold text-platform-text-secondary"
            >
              Non ora
            </button>
          </div>
        ) : null}

        {connectStep === "apple" ? (
          <div className="flex flex-col gap-3 text-[14.5px] leading-[1.45]">
            <FeedLinkBox url={feed?.url ?? ""} copied={copied} onCopy={() => void copyLink()} />
            <p>
              <b>Apple:</b> Impostazioni → Calendario → Account → Aggiungi account → Altro →
              Aggiungi calendario con iscrizione, poi incolla il link.
            </p>
            <p>
              <b>Outlook:</b> Calendario → Aggiungi calendario → Iscriviti dal Web, poi incolla
              il link.
            </p>
            <button
              type="button"
              className="text-[13px] font-semibold text-platform-teal"
              onClick={() => void postAction({ action: "rotate" })}
            >
              Rigenera il link
            </button>
          </div>
        ) : null}
      </PlatformSheet>
    </div>
  );
}

function FeedLinkBox({
  url,
  copied,
  onCopy,
}: {
  url: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="rounded-[14px] border border-platform-border bg-platform-surface p-3">
      <p className="break-all text-[12.5px] text-platform-text-secondary">{url || "Link in preparazione…"}</p>
      <PlatformButton variant="secondary" className="mt-2 h-11 w-full" onClick={onCopy}>
        {copied ? "Copiato" : "Copia"}
      </PlatformButton>
    </div>
  );
}
