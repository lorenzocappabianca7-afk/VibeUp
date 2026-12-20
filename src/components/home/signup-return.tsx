"use client";

import { useSignupCopy } from "@/lib/locale/use-localized";
import { isEmailAddress } from "@/lib/launch/fields";
import { useState } from "react";

export function SignupReturnLink({ className }: { className?: string }) {
  const copy = useSignupCopy();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className ?? "vu-return-link"} onClick={() => setOpen(true)}>
        {copy.alreadySignedUp}
      </button>
      {open ? <SignupReturnSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SignupReturnSheet({ onClose }: { onClose: () => void }) {
  const copy = useSignupCopy();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send() {
    if (busy) return;
    if (!isEmailAddress(email)) {
      setError(copy.returnEmailInvalid);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/launch/return-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        setBusy(false);
        setError(copy.returnSendFailed);
        return;
      }
    } catch {
      setBusy(false);
      setError(copy.returnSendFailed);
      return;
    }
    setBusy(false);
    setSent(true);
  }

  return (
    <div className="vu-return-layer" onClick={onClose}>
      <div
        className="vu-return-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="signup-return-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="signup-return-title">{copy.alreadySignedUp}</h2>
        {sent ? (
          <p>{copy.returnSent}</p>
        ) : (
          <>
            <label className="vu-return-label" htmlFor="signup-return-email">
              {copy.returnEmail}
            </label>
            <input
              id="signup-return-email"
              className="vu-input"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="nome@email.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            {error ? <p className="vu-signup-error">{error}</p> : null}
            <button type="button" className="vu-btn vu-cta" disabled={busy} onClick={() => void send()}>
              {busy ? copy.wait : copy.returnSend}
            </button>
          </>
        )}
        <button type="button" className="vu-text-btn" onClick={onClose}>
          {copy.close}
        </button>
      </div>
    </div>
  );
}
