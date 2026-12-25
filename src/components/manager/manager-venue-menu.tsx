"use client";

import { SafeImage } from "@/components/ui/safe-image";
import { useAppState } from "@/context/app-state-context";
import { useEffect, useRef, useState } from "react";

export function ManagerVenueMenu({
  imageUrl,
  onVenueData,
  onCalendarConnect,
  onSwitchToGuestView,
}: {
  imageUrl: string;
  onVenueData: () => void;
  onCalendarConnect: () => void;
  onSwitchToGuestView: () => void;
}) {
  const { switchAccount } = useAppState();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label="Menu del locale"
        aria-expanded={open}
        className="relative h-10 w-10 overflow-hidden rounded-full border border-platform-border bg-platform-surface"
      >
        {imageUrl ? (
          <SafeImage src={imageUrl} alt="" fill className="object-cover" sizes="40px" />
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-[16px] border border-platform-border bg-platform-surface py-1 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.7)]">
          <button
            type="button"
            className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-platform-text"
            onClick={() => {
              setOpen(false);
              onVenueData();
            }}
          >
            Dati del locale
          </button>
          <button
            type="button"
            className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-platform-text"
            onClick={() => {
              setOpen(false);
              onCalendarConnect();
            }}
          >
            Collegamento calendario
          </button>
          <button
            type="button"
            className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-platform-text"
            onClick={() => {
              setOpen(false);
              onSwitchToGuestView();
            }}
          >
            Passa alla vista ragazzi
          </button>
          <button
            type="button"
            className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-platform-text-secondary"
            onClick={() => {
              setOpen(false);
              switchAccount("account-guest");
            }}
          >
            Esci
          </button>
        </div>
      ) : null}
    </div>
  );
}
