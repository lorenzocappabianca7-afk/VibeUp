import { MissingPage } from "@/components/platform/missing-page";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.serviceMissing,
  path: "/service",
  canonical: false,
});

export default function ServiceNotFound() {
  return (
    <MissingPage
      title="Servizio non trovato"
      body="Il servizio che cerchi non esiste o è stato rimosso."
      cta="Torna alla Home"
      legacyCta="Torna a Esplora"
    />
  );
}
