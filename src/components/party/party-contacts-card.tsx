"use client";

import { toWaMePhoneDigits } from "@/lib/whatsapp";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { useEffect, useState } from "react";

type Contact = {
  confirmed: boolean;
  demo: boolean;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
};

export function PartyContactsCard({
  requestId,
  eventId,
  locationId,
  role,
}: {
  requestId?: string;
  eventId?: string;
  locationId?: string;
  role: "guest" | "manager";
}) {
  const [contact, setContact] = useState<Contact | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (requestId) params.set("requestId", requestId);
    if (eventId) params.set("eventId", eventId);
    if (locationId) params.set("locationId", locationId);
    if (![...params.keys()].length) return;
    let cancelled = false;
    void fetch(`/api/bookings/contacts?${params.toString()}`, {
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json().catch(() => null)) as {
          contact?: Contact | null;
        } | null;
        if (!cancelled && payload?.contact?.confirmed) {
          setContact(payload.contact);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [eventId, locationId, requestId]);

  if (!contact) return null;

  const phoneDigits = contact.phone ? toWaMePhoneDigits(contact.phone) : null;
  const telHref = contact.phone ? `tel:${contact.phone.replace(/\s/g, "")}` : null;
  const mailHref = contact.email ? `mailto:${contact.email}` : null;
  const waHref = phoneDigits ? `https://wa.me/${phoneDigits}` : null;

  return (
    <section className="rounded-[22px] border border-platform-border bg-platform-surface p-4 text-platform-text">
      <div className="flex items-center justify-between gap-2">
        <p className="font-[family-name:var(--font-brand)] text-[16px] font-extrabold">
          Contatti
        </p>
        {contact.demo ? (
          <span className="rounded-full border border-platform-teal px-2.5 py-0.5 text-[12px] font-semibold text-platform-teal">
            Demo
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-[15px] font-semibold">{contact.name}</p>
      {role === "guest" && contact.address ? (
        <p className="mt-1 text-[13.5px] text-platform-text-secondary">
          {contact.address}
        </p>
      ) : null}
      {contact.phone ? (
        <p className="mt-1 text-[13.5px] text-platform-text-secondary">
          {contact.phone}
        </p>
      ) : null}
      {contact.email ? (
        <p className="mt-1 text-[13.5px] text-platform-text-secondary">
          {contact.email}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {telHref ? (
          <a
            href={telHref}
            className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-platform-pink px-3 text-[13px] font-extrabold text-ink-inverse"
          >
            <Phone className="h-4 w-4" aria-hidden />
            Chiama
          </a>
        ) : (
          <span className="inline-flex h-11 items-center justify-center rounded-full border border-platform-border px-3 text-[13px] text-platform-text-tertiary">
            Chiama
          </span>
        )}
        {waHref ? (
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-platform-border px-3 text-[13px] font-semibold"
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            WhatsApp
          </a>
        ) : (
          <span className="inline-flex h-11 items-center justify-center rounded-full border border-platform-border px-3 text-[13px] text-platform-text-tertiary">
            WhatsApp
          </span>
        )}
        {mailHref ? (
          <a
            href={mailHref}
            className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-platform-border px-3 text-[13px] font-semibold"
          >
            <Mail className="h-4 w-4" aria-hidden />
            Email
          </a>
        ) : (
          <span className="inline-flex h-11 items-center justify-center rounded-full border border-platform-border px-3 text-[13px] text-platform-text-tertiary">
            Email
          </span>
        )}
      </div>
    </section>
  );
}
