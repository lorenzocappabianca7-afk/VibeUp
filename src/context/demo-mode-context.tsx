"use client";

import {
  clearDemoModeCookie,
  publishDemoMode,
  readDemoModeCookie,
  writeDemoModeCookie,
} from "@/lib/demo/mode";
import {
  clearDemoAttemptLocalState,
  clearDemoPartyCriteria,
  consumeDemoFreshEntry,
  demoIdleExpired,
  ensureDemoActivityClock,
  dismissDemoHomeTip,
  isDemoHomeTipDismissed,
  readDemoOwner,
  readDemoSession,
  touchDemoActivity,
  writeDemoOwner,
  writeDemoSession,
  writeDemoVisitId,
} from "@/lib/demo/session";
import {
  demoEntryIdentity,
  ensureSignupKnown,
  type DemoEntryIdentity,
} from "@/lib/demo/signup-gate";
import { clearStoredCompareSelections } from "@/context/app-state-context";
import { forceUnlockBodyScrollIfIdle } from "@/lib/body-scroll-lock";
import { claimDemoStep } from "@/lib/demo/steps";
import {
  catalogChoice,
  CUSTOM_VENUE_ID,
  type CustomVenueRecord,
} from "@/lib/demo/custom-venue";
import { saveDemoSubmission } from "@/lib/demo/submissions";
import { usesDemoShell } from "@/lib/demo/shell";
import {
  dispatchDemoLocalReset,
} from "@/lib/demo/testers";
import type {
  DemoChosenLocation,
  DemoFeedback,
  DemoLandingState,
  DemoSession,
} from "@/types/demo";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface DemoModeContextValue {
  isDemoMode: boolean;
  session: DemoSession | null;
  landingState: DemoLandingState;
  bootError: string | null;
  selectedLocations: DemoChosenLocation[];
  customVenue: CustomVenueRecord | null;
  bookedLocation: DemoChosenLocation | null;
  bookingConfirmed: boolean;
  homeTipDismissed: boolean;
  isDemoHomeLocked: boolean;
  /** True once /demo may show the tab bar. Stays false during the entry boot screen. */
  demoEntryReady: boolean;
  enterDemo: () => void;
  exitDemo: () => void;
  toggleDemoLocation: (location: DemoChosenLocation) => void;
  selectDemoLocation: (location: DemoChosenLocation | null) => void;
  confirmCustomVenue: (name: string) => void;
  persistDemoSelections: () => Promise<void>;
  setDemoBookedLocation: (location: DemoChosenLocation) => Promise<void>;
  markDemoBookingConfirmed: () => Promise<void>;
  dismissHomeTip: () => void;
  completeDemoSession: (feedback: DemoFeedback) => Promise<void>;
}

const DemoModeContext = createContext<DemoModeContextValue | null>(null);

function persist(session: DemoSession) {
  writeDemoSession(session);
  return session;
}

let demoBoot: Promise<DemoSession> | null = null;
let exitingToSite = false;

/** True from the click on «Torna al sito» / «Esci dalla demo» until the document unloads. */
export function isDemoExitToSite() {
  return exitingToSite;
}

/**
 * Drop the demo cookie and local attempt, then load `/` as a new document.
 * A client `router.replace` stays inside the demo shell: `/demo/rating`
 * answers `isDemoMode === false` with `router.replace("/demo")`,
 * and `/demo` then calls `enterDemo()` and writes the cookie back.
 */
export function leaveDemoForSite() {
  if (exitingToSite || typeof window === "undefined") return;
  exitingToSite = true;
  clearDemoModeCookie();
  publishDemoMode(false);
  demoBoot = null;
  clearDemoAttemptLocalState();
  dispatchDemoLocalReset();
  clearStoredCompareSelections();
  window.location.assign("/");
}

async function startDemoAttempt(identity: DemoEntryIdentity): Promise<DemoSession> {
  const sessionCreatedAt = new Date().toISOString();
  const saved = await saveDemoSubmission({
    payload: {
      signup_id: identity.signupId,
      firstName: "",
      lastName: "",
      email: identity.email,
      phone: "",
      privacyConsentAt: null,
      sessionCreatedAt,
      stepEnteredAt: sessionCreatedAt,
      selectedLocations: [],
      bookedLocation: null,
      bookingConfirmed: false,
      bookingConfirmedAt: null,
      completed: false,
      completedAt: null,
      custom_venue: null,
    },
  });

  if (!saved) {
    throw new Error("Non riesco a salvare i dati della demo. Riprova.");
  }

  const next: DemoSession = {
    id: saved.id,
    firstName: "",
    lastName: "",
    email: identity.email,
    phone: "",
    privacyConsentAt: "",
    sessionCreatedAt,
    selectedLocations: [],
    customVenue: null,
    bookedLocation: null,
    bookingConfirmed: false,
    bookingConfirmedAt: null,
    completed: false,
    completedAt: null,
  };

  writeDemoSession(next);
  writeDemoVisitId(next.id);
  if (identity.signupId) writeDemoOwner(identity.signupId);
  clearDemoPartyCriteria();
  touchDemoActivity();
  return next;
}

function restartDemoAfterIdle() {
  if (exitingToSite || typeof window === "undefined") return;
  clearDemoAttemptLocalState();
  dispatchDemoLocalReset();
  clearStoredCompareSelections();
  demoBoot = null;
  window.location.replace("/demo");
}

function createDemoAttempt(identity: DemoEntryIdentity) {
  if (!demoBoot) {
    demoBoot = startDemoAttempt(identity).catch((error) => {
      demoBoot = null;
      throw error;
    });
  }
  return demoBoot;
}

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const [demoActive, setDemoActive] = useState(false);
  const [demoEntryReady, setDemoEntryReady] = useState(false);
  const [session, setSession] = useState<DemoSession | null>(null);
  const [landingState, setLandingState] = useState<DemoLandingState>("ready");
  const [bootError, setBootError] = useState<string | null>(null);
  const [homeTipDismissed, setHomeTipDismissed] = useState(true);
  const bootedRef = useRef(false);
  const wasActiveRef = useRef(false);
  const attemptRef = useRef(0);
  const onDemoSurface = usesDemoShell(pathname, demoActive);

  if (!exitingToSite) publishDemoMode(onDemoSurface);

  const enterDemo = useCallback(() => {
    if (exitingToSite) return;
    writeDemoModeCookie();
    publishDemoMode(true);
    setDemoEntryReady(true);
    setDemoActive(true);
  }, []);

  const exitDemo = useCallback(() => {
    clearDemoModeCookie();
    publishDemoMode(false);
    demoBoot = null;
    bootedRef.current = false;
    wasActiveRef.current = false;
    attemptRef.current += 1;
    clearDemoAttemptLocalState();
    dispatchDemoLocalReset();
    setSession(null);
    setBootError(null);
    setHomeTipDismissed(true);
    setLandingState("ready");
    setDemoEntryReady(false);
    setDemoActive(false);
  }, []);

  useLayoutEffect(() => {
    if (usesDemoShell(pathname, true)) return;
    delete document.documentElement.dataset.demoMode;
    delete document.documentElement.dataset.confyClearance;
    forceUnlockBodyScrollIfIdle();
  }, [pathname]);

  useLayoutEffect(() => {
    if (exitingToSite) return;
    const cookieOn = readDemoModeCookie();
    if (cookieOn !== demoActive) {
      publishDemoMode(cookieOn && usesDemoShell(pathname, true));
      setDemoEntryReady(cookieOn);
      setDemoActive(cookieOn);
      return;
    }

    if (!demoActive) {
      if (wasActiveRef.current) {
        wasActiveRef.current = false;
        attemptRef.current += 1;
        demoBoot = null;
        bootedRef.current = false;
        setSession(null);
        setLandingState("ready");
        setBootError(null);
        setHomeTipDismissed(true);
      }
      return;
    }

    wasActiveRef.current = true;
    if (!usesDemoShell(pathname, true) || bootedRef.current) return;

    const identity = demoEntryIdentity();
    if (!identity) {
      clearDemoModeCookie();
      publishDemoMode(false);
      demoBoot = null;
      bootedRef.current = false;
      wasActiveRef.current = false;
      setDemoEntryReady(false);
      setDemoActive(false);
      return;
    }

    const attempt = attemptRef.current;
    bootedRef.current = true;

    const boot = () => {
      setLandingState("loading");
      setBootError(null);
      const fresh = consumeDemoFreshEntry();
      const existing = readDemoSession();
      const owner = readDemoOwner();
      const samePerson = !owner || owner === identity.signupId;
      const idle = demoIdleExpired();
      // Under 5 minutes, resume the visit. A finished visit keeps the thank-you screen.
      // After 5 minutes away, the old admin row stays and this open starts a new one.
      if (!fresh && existing && samePerson && !idle) {
        ensureDemoActivityClock();
        touchDemoActivity();
        setSession(existing);
        setHomeTipDismissed(isDemoHomeTipDismissed(existing.id));
        setLandingState(existing.completed ? "completed" : "ready");
        return;
      }
      clearDemoAttemptLocalState();
      dispatchDemoLocalReset();
      setSession(null);
      setHomeTipDismissed(true);

      void createDemoAttempt(identity)
        .then((next) => {
          if (exitingToSite || attempt !== attemptRef.current) return;
          setSession(next);
          setHomeTipDismissed(false);
          setLandingState("ready");
        })
        .catch((error: unknown) => {
          if (exitingToSite || attempt !== attemptRef.current) return;
          if (error instanceof Error && error.message === "demo_completed") {
            setBootError(null);
            setLandingState("completed");
            return;
          }
          bootedRef.current = false;
          setBootError(
            error instanceof Error
              ? error.message
              : "Non riesco a salvare i dati della demo. Riprova.",
          );
          setLandingState("error");
        });
    };

    if (!identity.signupId) {
      bootedRef.current = false;
      clearDemoModeCookie();
      publishDemoMode(false);
      demoBoot = null;
      wasActiveRef.current = false;
      setDemoEntryReady(false);
      setDemoActive(false);
      return;
    }

    void ensureSignupKnown(identity.signupId).then((ok) => {
      if (exitingToSite || attempt !== attemptRef.current) return;
      if (ok === false) {
        bootedRef.current = false;
        clearDemoModeCookie();
        publishDemoMode(false);
        demoBoot = null;
        wasActiveRef.current = false;
        setDemoEntryReady(false);
        setDemoActive(false);
        return;
      }
      boot();
    });
  }, [demoActive, pathname]);

  useEffect(() => {
    if (!demoActive) return;

    const onAction = () => {
      if (document.visibilityState === "hidden") return;
      touchDemoActivity();
    };
    const onLeave = () => {
      touchDemoActivity();
    };
    const onReturn = (event: Event) => {
      if (exitingToSite) return;
      if (event.type === "visibilitychange" && document.visibilityState === "hidden") {
        onLeave();
        return;
      }
      if (document.visibilityState === "hidden") return;
      const fromCache =
        event.type === "pageshow" && "persisted" in event && event.persisted === true;
      const fromHidden = event.type === "visibilitychange";
      const fromShow = event.type === "pageshow";
      if ((fromCache || fromHidden || fromShow) && demoIdleExpired()) {
        restartDemoAfterIdle();
        return;
      }
      if (!demoIdleExpired()) touchDemoActivity();
    };

    window.addEventListener("pointerdown", onAction, true);
    window.addEventListener("keydown", onAction, true);
    window.addEventListener("touchstart", onAction, true);
    window.addEventListener("scroll", onAction, true);
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pointerdown", onAction, true);
      window.removeEventListener("keydown", onAction, true);
      window.removeEventListener("touchstart", onAction, true);
      window.removeEventListener("scroll", onAction, true);
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [demoActive]);

  const selectDemoLocation = useCallback(
    (location: DemoChosenLocation | null) => {
      if (!demoActive) return;
      const current = readDemoSession();
      if (!current || current.completed || current.bookingConfirmed) return;
      const selectedLocations = location ? [location] : [];
      const next = persist({
        ...current,
        selectedLocations,
        customVenue: null,
      });
      setSession(next);
      const stepLocationAt = location ? claimDemoStep(next.id, "location") : null;
      void saveDemoSubmission({
        id: next.id,
        payload: {
          chosenLocation: catalogChoice(location),
          selectedLocations,
          custom_venue: null,
          ...(stepLocationAt ? { stepLocationAt } : {}),
        },
        optional: true,
      }).catch(() => undefined);
    },
    [demoActive],
  );

  const confirmCustomVenue = useCallback(
    (name: string) => {
      if (!demoActive) return;
      const current = readDemoSession();
      if (!current || current.completed || current.bookingConfirmed) return;
      const trimmed = name.trim();
      if (trimmed.length < 2) return;
      const at = new Date().toISOString();
      const customVenue: CustomVenueRecord = { name: trimmed, at };
      const location: DemoChosenLocation = { id: CUSTOM_VENUE_ID, name: trimmed };
      const next = persist({
        ...current,
        selectedLocations: [location],
        customVenue,
      });
      setSession(next);
      const stepLocationAt = claimDemoStep(next.id, "location");
      void saveDemoSubmission({
        id: next.id,
        payload: {
          chosenLocation: null,
          selectedLocations: [location],
          custom_venue: customVenue,
          ...(stepLocationAt ? { stepLocationAt } : {}),
        },
        optional: true,
      }).catch(() => undefined);
    },
    [demoActive],
  );

  const toggleDemoLocation = useCallback(
    (location: DemoChosenLocation) => {
      const current = readDemoSession();
      const selected = current?.selectedLocations.at(-1);
      selectDemoLocation(selected?.id === location.id ? null : location);
    },
    [selectDemoLocation],
  );

  const persistDemoSelections = useCallback(async () => {
    const current = readDemoSession();
    if (!demoActive || !current || current.completed) return;
    await saveDemoSubmission({
      id: current.id,
      payload: { selectedLocations: current.selectedLocations },
      optional: true,
    });
  }, [demoActive]);

  const setDemoBookedLocation = useCallback(
    async (location: DemoChosenLocation) => {
      if (!demoActive) return;
      const current = readDemoSession();
      if (!current || current.completed) return;
      const next = persist({ ...current, bookedLocation: location });
      setSession(next);
      await saveDemoSubmission({
        id: next.id,
        payload: {
          selectedLocations: next.selectedLocations.length
            ? next.selectedLocations
            : [location],
          chosenLocation: catalogChoice(location),
          bookedLocation: location,
          ...(location.id === CUSTOM_VENUE_ID && current.customVenue
            ? { custom_venue: current.customVenue }
            : {}),
        },
        optional: true,
      });
    },
    [demoActive],
  );

  const markDemoBookingConfirmed = useCallback(async () => {
    if (!demoActive) return;
    const current = readDemoSession();
    if (!current || current.completed) return;
    const bookingConfirmedAt =
      current.bookingConfirmedAt ?? new Date().toISOString();
    const stepEventAt = claimDemoStep(current.id, "event");
    const next = persist({
      ...current,
      bookingConfirmed: true,
      bookingConfirmedAt,
    });
    setSession(next);
    await saveDemoSubmission({
      id: next.id,
      payload: {
        bookingConfirmed: true,
        bookingConfirmedAt,
        bookedLocation: next.bookedLocation,
        chosenLocation: catalogChoice(
          next.bookedLocation ?? next.selectedLocations.at(-1) ?? null,
        ),
        selectedLocations: next.selectedLocations,
        ...(stepEventAt ? { stepEventAt } : {}),
      },
      optional: true,
    });
  }, [demoActive]);

  const dismissHomeTip = useCallback(() => {
    if (!session) return;
    dismissDemoHomeTip(session.id);
    setHomeTipDismissed(true);
  }, [session]);

  const completeDemoSession = useCallback(
    async (feedback: DemoFeedback) => {
      if (!demoActive || !session || session.completed) return;

      const completedAt = new Date().toISOString();
      const stepRatingAt = claimDemoStep(session.id, "rating") ?? completedAt;
      await saveDemoSubmission({
        id: session.id,
        payload: {
          selectedLocations: feedback.selectedLocations,
          chosenLocation: catalogChoice(
            feedback.selectedLocations.at(-1) ?? session.bookedLocation,
          ),
          bookedLocation: session.bookedLocation,
          bookingConfirmed: session.bookingConfirmed,
          bookingConfirmedAt: session.bookingConfirmedAt,
          rating: feedback.rating,
          wouldUseForEighteenth: feedback.wouldUseForEighteenth,
          completed: true,
          completedAt,
          stepRatingAt,
        },
      });

      const next: DemoSession = {
        ...session,
        selectedLocations: feedback.selectedLocations,
        completed: true,
        completedAt,
      };
      writeDemoSession(next);
      writeDemoVisitId(next.id);
      touchDemoActivity();
      setSession(next);
      setLandingState("completed");
    },
    [demoActive, session],
  );

  const isDemoHomeLocked =
    onDemoSurface &&
    landingState === "ready" &&
    !!session &&
    !session.completed &&
    !homeTipDismissed;

  const value = useMemo<DemoModeContextValue>(
    () => ({
      isDemoMode: onDemoSurface,
      session,
      landingState,
      bootError,
      selectedLocations: session?.selectedLocations ?? [],
      customVenue: session?.customVenue ?? null,
      bookedLocation: session?.bookedLocation ?? null,
      bookingConfirmed: session?.bookingConfirmed === true,
      homeTipDismissed,
      isDemoHomeLocked,
      demoEntryReady,
      enterDemo,
      exitDemo,
      toggleDemoLocation,
      selectDemoLocation,
      confirmCustomVenue,
      persistDemoSelections,
      setDemoBookedLocation,
      markDemoBookingConfirmed,
      dismissHomeTip,
      completeDemoSession,
    }),
    [
      bootError,
      completeDemoSession,
      confirmCustomVenue,
      demoActive,
      demoEntryReady,
      dismissHomeTip,
      enterDemo,
      exitDemo,
      homeTipDismissed,
      isDemoHomeLocked,
      landingState,
      markDemoBookingConfirmed,
      onDemoSurface,
      persistDemoSelections,
      selectDemoLocation,
      session,
      setDemoBookedLocation,
      toggleDemoLocation,
    ],
  );

  return (
    <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>
  );
}

const DEMO_MODE_FALLBACK: DemoModeContextValue = {
  isDemoMode: false,
  session: null,
  landingState: "ready",
  bootError: null,
  selectedLocations: [],
  bookedLocation: null,
  bookingConfirmed: false,
  homeTipDismissed: true,
  isDemoHomeLocked: false,
  demoEntryReady: false,
  enterDemo: () => undefined,
  exitDemo: () => undefined,
  toggleDemoLocation: () => undefined,
  selectDemoLocation: () => undefined,
  confirmCustomVenue: () => undefined,
  customVenue: null,
  persistDemoSelections: async () => undefined,
  setDemoBookedLocation: async () => undefined,
  markDemoBookingConfirmed: async () => undefined,
  dismissHomeTip: () => undefined,
  completeDemoSession: async () => undefined,
};

export function useDemoMode(): DemoModeContextValue {
  return useContext(DemoModeContext) ?? DEMO_MODE_FALLBACK;
}
