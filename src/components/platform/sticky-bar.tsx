import { cn, APP_SHELL_WIDTH_CLASS } from "@/lib/utils";
import type { ReactNode } from "react";

interface PlatformStickyBarProps {
  children: ReactNode;
  className?: string;
}

export function PlatformStickyBar({
  children,
  className,
}: PlatformStickyBarProps) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 mx-auto box-border w-full max-w-full px-3 pt-2",
        APP_SHELL_WIDTH_CLASS,
        className,
      )}
      style={{
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
        paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
      }}
    >
      {children}
    </div>
  );
}
