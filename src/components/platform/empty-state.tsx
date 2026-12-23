import { PlatformCard } from "@/components/platform/card";
import type { LucideIcon } from "lucide-react";

interface PlatformEmptyStateProps {
  icon?: LucideIcon;
  title: string;
  body?: string;
}

export function PlatformEmptyState({
  icon: Icon,
  title,
  body,
}: PlatformEmptyStateProps) {
  return (
    <PlatformCard className="px-4 py-10 text-center">
      {Icon ? (
        <Icon
          className="mx-auto h-7 w-7 text-platform-text-tertiary"
          strokeWidth={2}
          aria-hidden
        />
      ) : null}
      <p className="mt-3 text-[15px] font-semibold text-platform-text">{title}</p>
      {body ? (
        <p className="mt-1 text-[13px] text-platform-text-secondary">{body}</p>
      ) : null}
    </PlatformCard>
  );
}
