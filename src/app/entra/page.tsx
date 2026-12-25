import { EntraScreen } from "@/components/auth/entra-screen";
import {
  getServerAdminAccess,
  getServerVenueOwnerAccess,
} from "@/lib/auth/staff-access";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Entra in VibeUp",
  description:
    "Accedi a VibeUp con Google oppure con il codice email. Pagina riservata, non indicizzata.",
  path: "/entra",
  index: false,
});

export default async function EntraPage() {
  const access = await getServerAdminAccess();
  if (access === "allowed" || (await getServerVenueOwnerAccess())) {
    redirect("/?app=1");
  }
  if (access === "forbidden") redirect("/?avviso=lancio");
  return <EntraScreen />;
}
