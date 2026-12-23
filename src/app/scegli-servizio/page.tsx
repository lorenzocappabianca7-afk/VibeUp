import { ChooseServiceScreen } from "@/components/screens/choose-service-screen";
import { isDemoModeServer } from "@/lib/demo/mode.server";
import { isPlatformLive } from "@/lib/platform";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export default async function ChooseServicePage() {
  if (await isDemoModeServer()) redirect("/demo?tab=events");
  if (!isPlatformLive()) redirect("/");
  return (
    <Suspense fallback={null}>
      <ChooseServiceScreen />
    </Suspense>
  );
}
