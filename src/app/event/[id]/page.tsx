import { PlatformEventParty } from "@/components/events/platform-event-party";
import { isDemoModeServer } from "@/lib/demo/mode.server";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import { PLATFORM_SHELL_WIDTH_CLASS, cn } from "@/lib/utils";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

interface EventPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { id } = await params;
  return pageMetadata({
    ...STATIC_PAGE_METADATA.eventFallback,
    path: `/event/${id}`,
    index: false,
  });
}

export default async function EventPage({ params }: EventPageProps) {
  if (await isDemoModeServer()) {
    redirect("/demo?tab=events");
  }
  const { id } = await params;

  return (
    <div className={cn("mx-auto min-h-dvh bg-platform-bg", PLATFORM_SHELL_WIDTH_CLASS)}>
      <PlatformEventParty eventId={id} />
    </div>
  );
}
