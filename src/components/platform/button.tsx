"use client";

import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type PlatformButtonVariant = "primary" | "secondary" | "skip";

interface PlatformButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PlatformButtonVariant;
  children: ReactNode;
}

const VARIANT_CLASS: Record<PlatformButtonVariant, string> = {
  primary:
    "bg-platform-pink font-[family-name:var(--font-brand)] font-extrabold text-platform-bg",
  secondary:
    "border border-platform-border bg-transparent font-semibold text-platform-text",
  skip: "border-2 border-platform-teal bg-transparent font-semibold text-platform-teal",
};

export function PlatformButton({
  variant = "primary",
  className,
  children,
  type = "button",
  ...props
}: PlatformButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] transition-opacity disabled:opacity-50",
        VARIANT_CLASS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
