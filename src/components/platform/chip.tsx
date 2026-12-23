import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type PlatformChipTone = "neutral" | "included" | "todo";

interface PlatformChipProps {
  tone?: PlatformChipTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASS: Record<PlatformChipTone, string> = {
  neutral:
    "border border-platform-border bg-platform-surface text-platform-text-secondary",
  included:
    "border border-platform-teal-border bg-platform-teal-muted text-platform-teal",
  todo: "border border-platform-pink/30 bg-platform-pink-muted text-platform-pink",
};

export function PlatformChip({
  tone = "neutral",
  children,
  className,
}: PlatformChipProps) {
  return (
    <span
      className={cn(
        "inline-flex min-h-8 items-center rounded-full px-3 text-[13px] font-semibold",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
