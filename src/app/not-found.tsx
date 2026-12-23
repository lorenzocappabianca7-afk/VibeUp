import { MissingPage } from "@/components/platform/missing-page";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.notFound,
  path: "/",
  canonical: false,
});

export default function NotFound() {
  return (
    <MissingPage
      title="Pagina non trovata"
      body="Il link che hai aperto non esiste o non è più disponibile."
      cta="Torna alla home"
    />
  );
}
