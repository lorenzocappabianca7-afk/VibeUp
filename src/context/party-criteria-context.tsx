"use client";

import { useDemoMode } from "@/context/demo-mode-context";
import { markDemoStep } from "@/lib/demo/steps";
import {
  clearDemoPartyCriteria,
  readDemoPartyCriteria,
  writeDemoPartyCriteria,
} from "@/lib/demo/session";
import { DEMO_LOCAL_RESET_EVENT } from "@/lib/demo/testers";
import { forgetPersistedPartyCriteria } from "@/lib/party-criteria-storage";
import type { PartyCriteria } from "@/types/party-criteria";
import {
  emptyPartyCriteria,
  normalizePartyCriteria,
} from "@/types/party-criteria";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

interface PartyCriteriaContextValue {
  criteria: PartyCriteria;
  /** True after the user completed the Home wizard in this app session. */
  hasAppliedCriteria: boolean;
  homeBannerText: string;
  setHomeBannerText: (text: string) => void;
  applyCriteria: (next: PartyCriteria) => void;
  clearCriteria: () => void;
  /** Bumps when Esplora asks to reopen the wizard on the services step. */
  servicesStepRequest: number;
  requestServicesStep: () => void;
}

const PartyCriteriaContext = createContext<PartyCriteriaContextValue | null>(
  null,
);

const DEFAULT_BANNER = "Organizza il tuo 18";

export function PartyCriteriaProvider({ children }: { children: ReactNode }) {
  const { isDemoMode, session, landingState } = useDemoMode();
  const [criteria, setCriteria] = useState<PartyCriteria>(emptyPartyCriteria);
  const [hasAppliedCriteria, setHasAppliedCriteria] = useState(false);
  const [homeBannerText, setHomeBannerText] = useState(DEFAULT_BANNER);
  const [servicesStepRequest, setServicesStepRequest] = useState(0);

  useEffect(() => {
    forgetPersistedPartyCriteria();
  }, []);

  useEffect(() => {
    if (!isDemoMode || landingState !== "ready" || !session || session.completed) {
      return;
    }
    const stored = readDemoPartyCriteria(session.id);
    if (!stored) return;
    setCriteria(stored);
    setHasAppliedCriteria(true);
  }, [isDemoMode, landingState, session?.completed, session?.id]);

  useEffect(() => {
    const onReset = () => {
      setCriteria(emptyPartyCriteria);
      setHasAppliedCriteria(false);
      clearDemoPartyCriteria();
    };
    window.addEventListener(DEMO_LOCAL_RESET_EVENT, onReset);
    return () => window.removeEventListener(DEMO_LOCAL_RESET_EVENT, onReset);
  }, []);

  const applyCriteria = useCallback(
    (next: PartyCriteria) => {
      if (isDemoMode && session?.bookingConfirmed) return;
      const normalized = normalizePartyCriteria({
        ...next,
        freeText: next.freeText.trim(),
      });
      setCriteria(normalized);
      setHasAppliedCriteria(true);
      if (isDemoMode && session && !session.completed && !session.bookingConfirmed) {
        writeDemoPartyCriteria(session.id, normalized);
        markDemoStep("criteria", {
          partyCriteria: {
            dates: normalized.dates,
            guestCount: normalized.guestCount,
            budgetBands: normalized.budgetBands,
            budgetMin: normalized.budgetMin,
            budgetMax: normalized.budgetMax,
            partyServices: normalized.partyServices,
            freeText: normalized.freeText,
          },
        });
      }
    },
    [isDemoMode, session],
  );

  const requestServicesStep = useCallback(() => {
    setServicesStepRequest((current) => current + 1);
  }, []);

  const clearCriteria = useCallback(() => {
    setCriteria(emptyPartyCriteria);
    setHasAppliedCriteria(false);
    forgetPersistedPartyCriteria();
    if (isDemoMode) clearDemoPartyCriteria();
  }, [isDemoMode]);

  const value = useMemo(
    () => ({
      criteria,
      hasAppliedCriteria,
      homeBannerText,
      setHomeBannerText,
      applyCriteria,
      clearCriteria,
      servicesStepRequest,
      requestServicesStep,
    }),
    [
      applyCriteria,
      clearCriteria,
      criteria,
      hasAppliedCriteria,
      homeBannerText,
      requestServicesStep,
      servicesStepRequest,
    ],
  );

  return (
    <PartyCriteriaContext.Provider value={value}>
      {children}
    </PartyCriteriaContext.Provider>
  );
}

export function usePartyCriteria() {
  const context = useContext(PartyCriteriaContext);
  if (!context) {
    throw new Error(
      "usePartyCriteria must be used within PartyCriteriaProvider",
    );
  }
  return context;
}
