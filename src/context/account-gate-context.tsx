"use client";

import {
  CreateAccountModal,
  type AuthModalMode,
} from "@/components/auth/create-account-modal";
import { EnterVibeUpModal } from "@/components/auth/enter-vibeup-modal";
import { useDemoMode } from "@/context/demo-mode-context";
import { GUEST_USER, useAppState } from "@/context/app-state-context";
import { requestActivationEmail } from "@/lib/auth/request-activation-email";
import { getSupabaseBrowser, isSupabaseBrowserConfigured } from "@/lib/supabase/browser";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type PendingAction = () => void;

interface OpenAuthOptions {
  mode?: AuthModalMode;
  email?: string;
  reason?: string;
}

interface AccountGateContextValue {
  requireAccount: (action: PendingAction, reason?: string) => boolean;
  /** Open auth sheet without a pending action (e.g. Profilo → Accedi). */
  openAuth: (options?: OpenAuthOptions) => void;
}

const AccountGateContext = createContext<AccountGateContextValue | null>(null);

const DEFAULT_REASON =
  "Per continuare accedi al tuo account oppure creane uno nuovo.";

export function AccountGateProvider({ children }: { children: ReactNode }) {
  const {
    createAccount,
    currentUser,
    isGuest,
    isStorageHydrated,
    isAccountLocked,
  } = useAppState();
  const { isDemoMode } = useDemoMode();
  const [modalReason, setModalReason] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<AuthModalMode>("login");
  const [modalEmail, setModalEmail] = useState("");
  const pendingActionRef = useRef<PendingAction | null>(null);
  const runAfterAccountRef = useRef(false);
  const pendingReasonRef = useRef(DEFAULT_REASON);
  const waitingForHydrationRef = useRef(false);
  const wasLockedRef = useRef(false);

  const hasAccount =
    !isGuest && currentUser.id !== GUEST_USER.id;
  const canUseAccount = hasAccount && !isAccountLocked;

  // Logged-in users never see the create-account modal.
  if (hasAccount && modalReason !== null) {
    setModalReason(null);
  }

  const open = modalReason !== null && !hasAccount;

  const runPendingAction = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    runAfterAccountRef.current = false;
    waitingForHydrationRef.current = false;
    action?.();
  }, []);

  useEffect(() => {
    if (isAccountLocked) {
      wasLockedRef.current = true;
    }
  }, [isAccountLocked]);

  useEffect(() => {
    if (!isStorageHydrated) return;

    if (canUseAccount) {
      wasLockedRef.current = false;
      if (runAfterAccountRef.current || pendingActionRef.current) {
        runPendingAction();
      }
      return;
    }

    // Drop queued actions only when leaving a locked session as guest.
    if (wasLockedRef.current && isGuest) {
      pendingActionRef.current = null;
      runAfterAccountRef.current = false;
      wasLockedRef.current = false;
    }

    if (waitingForHydrationRef.current && pendingActionRef.current) {
      waitingForHydrationRef.current = false;
      setModalReason(pendingReasonRef.current);
    }
  }, [canUseAccount, isGuest, isStorageHydrated, runPendingAction]);

  const openAuth = useCallback((options?: OpenAuthOptions) => {
    setModalMode(options?.mode ?? "login");
    setModalEmail(options?.email?.trim().toLowerCase() ?? "");
    setModalReason(options?.reason ?? "Accedi al tuo account VibeUp.");
  }, []);

  const requireAccount = useCallback(
    (action: PendingAction, nextReason = DEFAULT_REASON) => {
      if (!isStorageHydrated) {
        pendingActionRef.current = action;
        pendingReasonRef.current = nextReason;
        waitingForHydrationRef.current = true;
        return false;
      }

      if (canUseAccount) {
        action();
        return true;
      }

      // Account exists but is locked: wait for unlock, then run the action.
      if (hasAccount && isAccountLocked) {
        pendingActionRef.current = action;
        return false;
      }

      pendingActionRef.current = action;
      pendingReasonRef.current = nextReason;
      setModalMode("login");
      setModalEmail("");
      setModalReason(nextReason);
      return false;
    },
    [canUseAccount, hasAccount, isAccountLocked, isStorageHydrated],
  );

  function handleClose() {
    setModalReason(null);
    setModalEmail("");
    pendingActionRef.current = null;
    runAfterAccountRef.current = false;
    waitingForHydrationRef.current = false;
  }

  function handleSubmit(account: {
    name: string;
    email: string;
    phoneNumber: string;
    password: string;
    mode: "register" | "login" | "reset";
  }) {
    if (account.mode !== "reset") {
      runAfterAccountRef.current = true;
    }
    return (async () => {
      const result = await createAccount({
        ...account,
        requireNew: account.mode === "register",
      });
      if (!result.ok) {
        runAfterAccountRef.current = false;
        throw new Error(result.error);
      }
      if (account.mode === "reset") {
        return;
      }
      if (
        result.needsEmailActivation &&
        result.activationToken &&
        result.email
      ) {
        const emailResult = await requestActivationEmail({
          email: result.email,
          name: result.name ?? account.name,
          token: result.activationToken,
        });
        if (!emailResult.ok) {
          console.warn("[activation-email]", emailResult.error);
        }
      }
      if (result.needsEmailActivation) {
        runAfterAccountRef.current = false;
        return {
          needsEmailActivation: true,
          email: result.email ?? account.email,
        };
      }
      setModalReason(null);
      setModalEmail("");
    })();
  }

  async function handlePasswordlessEntered() {
    runAfterAccountRef.current = true;
    if (isSupabaseBrowserConfigured()) {
      await getSupabaseBrowser().auth.getSession();
    }
    setModalReason(null);
    setModalEmail("");
    window.location.reload();
  }

  return (
    <AccountGateContext.Provider value={{ requireAccount, openAuth }}>
      {children}
      {isDemoMode ? (
        <CreateAccountModal
          open={open}
          reason={modalReason ?? DEFAULT_REASON}
          initialMode={modalMode}
          initialEmail={modalEmail}
          onClose={handleClose}
          onSubmit={handleSubmit}
        />
      ) : (
        <EnterVibeUpModal
          open={open}
          reason={modalReason ?? "Entra con Google oppure con il codice email."}
          initialEmail={modalEmail}
          onClose={handleClose}
          onEntered={handlePasswordlessEntered}
        />
      )}
    </AccountGateContext.Provider>
  );
}

export function useAccountGate() {
  const context = useContext(AccountGateContext);
  if (!context) {
    throw new Error("useAccountGate must be used within AccountGateProvider");
  }
  return context;
}
