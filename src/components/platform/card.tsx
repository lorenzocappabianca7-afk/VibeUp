import { cn } from "@/lib/utils";
import type { HTMLAttributes, ReactNode } from "react";

interface PlatformCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function PlatformCard({
  children,
  className,
  ...props
}: PlatformCardProps) {
  return (
    <div
      className={cn(
        "rounded-[22px] border border-platform-border bg-platform-surface p-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
