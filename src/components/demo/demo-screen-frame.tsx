"use client";

import { useDemoMode } from "@/context/demo-mode-context";
import { scrollDemoPageToTop } from "@/lib/demo/scroll-top";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";

/** Warm the next demo screens so DJ, photographer, and Eventi do not open empty. */
export function DemoScreenFrame({ children }: { children: ReactNode }) {
  const { isDemoMode, session, bookingConfirmed } = useDemoMode();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const router = useRouter();
  const routeKey = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    if (!isDemoMode) return;
    router.prefetch("/demo/dj");
    router.prefetch("/demo/photographer");
    router.prefetch("/demo?tab=events");
    router.prefetch("/demo/rating");
    void import("@/components/screens/my-events-screen");
    void import("@/components/screens/explore-screen");
    void import("@/components/demo/demo-vendor-pick-screen");
  }, [isDemoMode, router, session?.id]);

  useEffect(() => {
    if (!isDemoMode) return;
    scrollDemoPageToTop();
  }, [isDemoMode, routeKey, bookingConfirmed]);

  return children;
}
