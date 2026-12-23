import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface PlatformPageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function PlatformPageHeader({
  title,
  subtitle,
  action,
  className,
}: PlatformPageHeaderProps) {
  return (
    <header
      className={cn("flex min-w-0 items-start justify-between gap-3", className)}
    >
      <div className="min-w-0 flex-1">
        <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-tight text-platform-text">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-[14px] text-platform-text-secondary">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
