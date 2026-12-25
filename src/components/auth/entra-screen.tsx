"use client";

import { EnterVibeUpModal } from "@/components/auth/enter-vibeup-modal";
import { useRouter } from "next/navigation";

export function EntraScreen() {
  const router = useRouter();

  return (
    <main className="min-h-dvh bg-background">
      <EnterVibeUpModal
        open
        nextPath="/entra"
        onClose={() => router.push("/")}
        onEntered={() => {
          window.location.assign("/entra");
        }}
      />
    </main>
  );
}
