"use client";

import { useAppState } from "@/context/app-state-context";
import { useDemoMode } from "@/context/demo-mode-context";
import { useDemoLanguage } from "@/context/demo-language-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { hasVisibleOverlay } from "@/lib/body-scroll-lock";
import { DEMO_NUDGE_EVENT, requestDemoNudge } from "@/lib/demo/nudge";
import { DEMO_SERVICE_ADDED_EVENT, readDemoAddedService } from "@/lib/demo/added-service";
import { demoMissingServiceIds } from "@/lib/demo/missing-services";
import { demoLocationIncludesVendor } from "@/lib/demo/vendor-picks";
import { isDemoGuideSkipped, skipDemoGuide } from "@/lib/demo/session";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

/** Confy and the home dim share this clock, so they start on the same frame. */
const CONFY_ENTRANCE_MS = 1500;
let confyRevealed = false;
let confyEntranceArmed = false;
let confyEntranceTimer = 0;
const confyEntranceListeners = new Set<() => void>();

function emitConfyEntrance() {
  for (const listener of confyEntranceListeners) listener();
}

function armConfyEntrance() {
  if (confyEntranceArmed || confyRevealed) return;
  confyEntranceArmed = true;
  confyEntranceTimer = window.setTimeout(() => {
    confyRevealed = true;
    emitConfyEntrance();
  }, CONFY_ENTRANCE_MS);
}

function resetConfyEntrance() {
  if (!confyEntranceArmed && !confyRevealed) return;
  window.clearTimeout(confyEntranceTimer);
  confyEntranceArmed = false;
  confyRevealed = false;
  emitConfyEntrance();
}

function useConfyRevealed() {
  const { isDemoMode } = useDemoMode();
  const revealed = useSyncExternalStore(
    (listener) => {
      confyEntranceListeners.add(listener);
      return () => confyEntranceListeners.delete(listener);
    },
    () => confyRevealed,
    () => false,
  );
  useEffect(() => {
    if (!isDemoMode) {
      resetConfyEntrance();
      return;
    }
    armConfyEntrance();
  }, [isDemoMode]);
  return isDemoMode && revealed;
}

const STEPS = {
  home: {
    title: "Ciao, sono Marlon!",
    body: "Tocca «Crea la tua festa»: ti chiedo data, invitati, servizi e budget.",
  },
  location: {
    title: "Ottimo!",
    body: "Ora tocca la location che ti piace di più. Puoi anche confrontarne 2-3 con «Confronta».",
  },
  request: {
    title: "Perfetto!",
    body: "Tocca «Invia richiesta di disponibilità» qui sotto.",
  },
  dj: {
    title: "Perfetto!",
    body: "Scegli un DJ, oppure salta se non ti serve.",
  },
  photographer: {
    title: "Perfetto!",
    body: "Ora il fotografo: stessa cosa.",
  },
  event: {
    title: "La tua festa è confermata!",
    body: "Ora prova ad aggiungere un servizio che manca: tocca uno di quelli nel riquadro nero.",
  },
  rating: {
    title: "Perfetto, ora il tuo 18 è completo!",
    body: "Tocca «Continua» per dirci cosa ne pensi.",
  },
} as const;

type GuideStepId = keyof typeof STEPS;

function dismissedStepKey(sessionId: string) {
  return `vu-confy-dismiss-step:${sessionId}`;
}

function readDismissedStep(sessionId: string) {
  if (typeof window === "undefined") return null;
  try {
    const step = Number(window.sessionStorage.getItem(dismissedStepKey(sessionId)));
    return step >= 1 && step <= 7 ? step : null;
  } catch {
    return null;
  }
}

function guideSteps(input: {
  djIncluded: boolean;
  photographerIncluded: boolean;
}): GuideStepId[] {
  const steps: GuideStepId[] = ["home", "location", "request"];
  if (!input.djIncluded) steps.push("dj");
  if (!input.photographerIncluded) steps.push("photographer");
  steps.push("event", "rating");
  return steps;
}

function guideStepId(input: {
  bookingConfirmed: boolean;
  hasLocation: boolean;
  hasAppliedCriteria: boolean;
  serviceReady: boolean;
  vendorKind: "dj" | "photographer" | null;
}): GuideStepId {
  if (input.bookingConfirmed && input.serviceReady) return "rating";
  if (input.bookingConfirmed) return "event";
  if (input.vendorKind === "photographer") return "photographer";
  if (input.vendorKind === "dj") return "dj";
  if (input.hasLocation) return "request";
  if (input.hasAppliedCriteria) return "location";
  return "home";
}

/** Dims a block until the party exists. A tap asks Confy to remind them. */
export function DemoHomeLockedDim({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { t } = useDemoLanguage();
  const { isDemoMode, session, bookingConfirmed, landingState } = useDemoMode();
  const { hasAppliedCriteria } = usePartyCriteria();
  const revealed = useConfyRevealed();
  const awaitingSession =
    isDemoMode && !session && landingState !== "error" && landingState !== "completed";
  const locked =
    revealed &&
    isDemoMode &&
    !session?.completed &&
    !bookingConfirmed &&
    !hasAppliedCriteria &&
    (Boolean(session) || awaitingSession);
  if (!locked) return <div className={className}>{children}</div>;

  return (
    <div className={cn("relative", className)}>
      <div className="pointer-events-none opacity-30 select-none" inert>
        {children}
      </div>
      <button
        type="button"
        tabIndex={-1}
        className="absolute inset-0 cursor-pointer"
        aria-label={t("Prima crea la tua festa")}
        onClick={() => requestDemoNudge()}
      />
    </div>
  );
}

export function DemoConfyGuide() {
  const { t } = useDemoLanguage();
  const pathname = usePathname() || "/";
  const { isDemoMode, session, landingState, bookingConfirmed, selectedLocations, bookedLocation } =
    useDemoMode();
  const { managedListings } = useAppState();
  const { hasAppliedCriteria } = usePartyCriteria();
  const [serviceAdded, setServiceAdded] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [dismissedStep, setDismissedStep] = useState<number | null>(null);
  const [trackedSessionId, setTrackedSessionId] = useState<string | null>(null);
  if (session && session.id !== trackedSessionId) {
    const carried = trackedSessionId === null;
    setTrackedSessionId(session.id);
    setSkipped(isDemoGuideSkipped(session.id) || (carried && skipped));
    setDismissedStep(readDismissedStep(session.id) ?? (carried ? dismissedStep : null));
    setServiceAdded(Boolean(readDemoAddedService(session.id)));
  }
  const [nudge, setNudge] = useState(false);
  const [hop, setHop] = useState(0);
  const [blocked, setBlocked] = useState(false);
  const [clearance, setClearance] = useState("");
  const mascotRef = useRef<HTMLImageElement>(null);
  const nudgeUntil = useRef(0);
  const revealed = useConfyRevealed();

  useEffect(() => {
    if (!session) return;
    if (skipped) skipDemoGuide(session.id);
    if (dismissedStep != null) {
      try {
        window.sessionStorage.setItem(dismissedStepKey(session.id), String(dismissedStep));
      } catch {
        /* the in-memory hide still lasts until the step changes */
      }
    }
    const onAdded = () => setServiceAdded(true);
    window.addEventListener(DEMO_SERVICE_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(DEMO_SERVICE_ADDED_EVENT, onAdded);
  }, [dismissedStep, session, skipped]);

  useEffect(() => {
    const onNudge = () => {
      const now = Date.now();
      if (now < nudgeUntil.current) return;
      nudgeUntil.current = now + 420;
      setNudge(true);
      setHop((value) => value + 1);
    };
    window.addEventListener(DEMO_NUDGE_EVENT, onNudge);
    return () => window.removeEventListener(DEMO_NUDGE_EVENT, onNudge);
  }, []);

  useEffect(() => {
    if (!nudge) return;
    const timer = window.setTimeout(() => setNudge(false), 2800);
    return () => window.clearTimeout(timer);
  }, [nudge, hop]);

  useEffect(() => {
    const mascot = mascotRef.current;
    if (!mascot || hop === 0) return;
    mascot.classList.remove("vu-confy-hop");
    void mascot.getBoundingClientRect();
    mascot.classList.add("vu-confy-hop");
  }, [hop]);

  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let maxHeight = viewport?.height ?? window.innerHeight;
    let last = "";
    const compute = () => {
      if (viewport) maxHeight = Math.max(maxHeight, viewport.height);
      const keyboard = viewport ? maxHeight - viewport.height > 120 : false;
      const onLocation = pathname.startsWith("/location");
      const clearance = root.dataset.confyClearance ?? "";
      const nextBlocked =
        keyboard || onLocation || clearance === "hide" || hasVisibleOverlay();
      const key = `${nextBlocked ? "1" : "0"}|${clearance}`;
      if (key === last) return;
      last = key;
      setClearance(clearance);
      setBlocked(nextBlocked);
    };
    const observer = new MutationObserver(compute);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ["data-confy-clearance"],
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-overlay-open"],
    });
    viewport?.addEventListener("resize", compute);
    compute();
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", compute);
    };
  }, [pathname]);

  const awaitingSession =
    isDemoMode && !session && landingState !== "error" && landingState !== "completed";
  const locationId = bookedLocation?.id ?? selectedLocations.at(-1)?.id ?? null;
  const nothingToAdd =
    demoMissingServiceIds({
      locationId,
      listings: managedListings,
    }).length === 0;
  const location = bookedLocation ?? selectedLocations.at(-1) ?? null;
  const vendorKind =
    pathname.startsWith("/demo/photographer")
      ? "photographer"
      : pathname.startsWith("/demo/dj")
        ? "dj"
        : null;
  const steps = guideSteps({
    djIncluded: demoLocationIncludesVendor(location, "dj", managedListings),
    photographerIncluded: demoLocationIncludesVendor(
      location,
      "photographer",
      managedListings,
    ),
  });
  const stepId = session
    ? guideStepId({
        bookingConfirmed,
        hasLocation: selectedLocations.length > 0,
        hasAppliedCriteria,
        serviceReady: serviceAdded || nothingToAdd,
        vendorKind,
      })
    : "home";
  const step = Math.max(1, steps.indexOf(stepId) + 1);
  const stepTotal = steps.length;
  const stepRaised =
    stepId === "event" || stepId === "rating"
      ? "16rem"
      : stepId === "dj" || stepId === "photographer"
        ? "9.6rem"
        : stepId === "request"
          ? "13.75rem"
          : "5.4rem";
  const raised =
    clearance === "compare" && (stepId === "home" || stepId === "location")
      ? "8.5rem"
      : clearance === "compare" && stepId === "request"
        ? "13.75rem"
        : stepRaised;
  const guideOpen =
    isDemoMode &&
    !blocked &&
    !session?.completed &&
    (Boolean(session) || awaitingSession) &&
    !(skipped && !nudge) &&
    (revealed || nudge) &&
    !(dismissedStep === step && !nudge);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!guideOpen) {
      root.style.removeProperty("--vu-demo-pad");
      return;
    }
    // `raised` is the bubble's bottom edge. The stack is about 8.5rem tall;
    // the rest lets the last row scroll fully clear of it, with a little air.
    root.style.setProperty(
      "--vu-demo-pad",
      `calc(${raised} + 11rem + env(safe-area-inset-bottom, 0px))`,
    );
    return () => {
      root.style.removeProperty("--vu-demo-pad");
    };
  }, [guideOpen, raised]);

  if (!guideOpen) return null;

  const message = nudge
    ? { title: "Prima crea la tua festa 👆", body: "" }
    : STEPS[stepId];
  const bottom = `calc(${raised} + env(safe-area-inset-bottom, 0px))`;

  function hide() {
    if (session) skipDemoGuide(session.id);
    setSkipped(true);
    setNudge(false);
  }

  function dismissStep() {
    if (session) {
      try {
        window.sessionStorage.setItem(dismissedStepKey(session.id), String(step));
      } catch {
        /* the in-memory hide still lasts until the step changes */
      }
    }
    setDismissedStep(step);
    setNudge(false);
  }

  return (
    <div
      className={`vu-confy-in pointer-events-none fixed inset-x-0 ${
        vendorKind ? "z-[56]" : "z-[52]"
      } mx-auto flex w-full max-w-full items-end overflow-x-clip px-4 sm:max-w-[430px]`}
      style={{ bottom }}
    >
      <img
        ref={mascotRef}
        src="/demo/confy.svg"
        alt=""
        aria-hidden
        width={112}
        height={112}
        fetchPriority="high"
        className="pointer-events-none h-28 w-28 shrink-0"
        style={{ marginRight: -14 }}
      />
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none relative mb-[18px] min-w-0 flex-1 rounded-[18px] rounded-bl-[6px] bg-[#F5F5F7] py-3.5 pl-4 pr-8 text-[#0F1115] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.7)]"
      >
        <button
          type="button"
          onClick={dismissStep}
          className="pointer-events-auto absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[#6B6E76]"
          aria-label={t("Chiudi la guida")}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <p className="pr-6 font-[family-name:var(--font-brand)] text-[15px] font-extrabold leading-tight">
          {t(message.title)}
        </p>
        {message.body ? (
          <p className="mt-1 text-sm leading-snug text-[#2A2C33]">{t(message.body)}</p>
        ) : null}
        {nudge ? null : (
          <p className="mt-2 flex items-center justify-between gap-3 text-xs text-[#6B6E76]">
            <span>
              {t("Passo {n} di {total}")
                .replaceAll("{n}", String(step))
                .replaceAll("{total}", String(stepTotal))}
            </span>
            <button type="button" onClick={hide} className="pointer-events-auto underline">
              {t("Salta la guida")}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
