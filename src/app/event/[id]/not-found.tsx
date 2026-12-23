import { MissingPage } from "@/components/platform/missing-page";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.eventFallback,
  title: "Evento non trovato",
  description:
    "Questo evento non è disponibile su VibeUp. Torna alla home per vedere i tuoi eventi o iniziare a organizzare una nuova festa in Piemonte.",
  path: "/event",
  canonical: false,
});

export default function EventNotFound() {
  return (
    <MissingPage
      title="Evento non trovato"
      body="L'evento che cerchi non esiste o è stato rimosso."
      cta="Torna a La mia festa"
      legacyCta="Torna ai Miei Eventi"
    />
  );
}
