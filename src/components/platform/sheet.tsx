"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import type { ReactNode } from "react";

interface PlatformSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

export function PlatformSheet({
  open,
  title,
  onClose,
  children,
  footer,
}: PlatformSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center"
      data-overlay-open="true"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Chiudi"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-[22px] border border-platform-border bg-platform-surface",
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby="platform-sheet-title"
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-platform-divider" />
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h2
            id="platform-sheet-title"
            className="font-[family-name:var(--font-brand)] text-[22px] font-extrabold tracking-tight text-platform-text"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-platform-border text-platform-text-secondary"
            aria-label="Chiudi"
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">{children}</div>
        {footer ? (
          <div className="border-t border-platform-divider px-5 py-4">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
