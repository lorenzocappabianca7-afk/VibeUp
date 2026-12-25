"use client";

import { HomeTabLink } from "@/components/navigation/home-tab-link";
import { ArrowLeft, Briefcase, CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";

export function BusinessOnboardingView(_props: {
  listingId?: string;
  createNew?: boolean;
}) {
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/venue-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venueName, address, phone, email }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(payload.error || "Non sono riuscito a inviare la richiesta.");
        return;
      }
      setSuccess(true);
    } catch {
      setError("Non sono riuscito a inviare la richiesta. Controlla la connessione.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <HomeTabLink
        tab="profile"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-black/60 transition-colors hover:text-primary-black"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Torna al Profilo
      </HomeTabLink>

      <header>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/25 px-3 py-1 text-xs font-semibold text-amber-700">
          <Briefcase className="h-3.5 w-3.5" aria-hidden />
          Accesso locale
        </span>
        <h1 className="mt-3 text-2xl font-bold text-primary-black">
          Richiedi accesso per il tuo locale
        </h1>
        <p className="mt-2 text-sm text-primary-black/60">
          Compila i dati del locale. Un amministratore controlla la richiesta e
          ti assegna l’accesso gestore.
        </p>
      </header>

      {success ? (
        <div className="rounded-3xl border border-brand-teal/30 bg-brand-teal/10 p-5">
          <CheckCircle2 className="h-6 w-6 text-brand-teal" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-primary-black">
            Richiesta in attesa. Finché un admin non assegna il locale resti un utente normale.
          </p>
        </div>
      ) : (
        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3">
          <input
            value={venueName}
            onChange={(event) => setVenueName(event.target.value)}
            placeholder="Nome locale"
            required
            className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base outline-none focus:border-brand-teal"
          />
          <input
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="Indirizzo"
            required
            className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base outline-none focus:border-brand-teal"
          />
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="Telefono"
            required
            className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base outline-none focus:border-brand-teal"
          />
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Email"
            required
            className="w-full rounded-2xl border border-primary-black/10 bg-background px-3 py-2.5 text-base outline-none focus:border-brand-teal"
          />
          {error ? (
            <p className="text-xs font-medium text-brand-pink">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-paper px-4 py-3 text-sm font-semibold text-ink-inverse disabled:opacity-60"
          >
            {submitting ? "Invio…" : "Invia richiesta"}
          </button>
        </form>
      )}
    </div>
  );
}
