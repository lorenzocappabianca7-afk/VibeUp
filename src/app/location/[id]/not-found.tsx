import { MissingPage } from "@/components/platform/missing-page";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.locationMissing,
  path: "/location",
  canonical: false,
});

export default function LocationNotFound() {
  return (
    <MissingPage
      title="Location non trovata"
      body="La location che cerchi non esiste o è stata rimossa."
      cta="Torna alla Home"
      legacyCta="Torna a Esplora"
    />
  );
}
