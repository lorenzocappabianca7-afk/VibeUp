import { LocationPageClient } from "@/components/location/location-page-client";
import { isDemoModeServer } from "@/lib/demo/mode.server";
import { pageMetadata } from "@/lib/seo";
import {
  resolvePreviewLocation,
  resolvePublicLocation,
} from "@/lib/resolve-public-listing";
import type { Location } from "@/types/location";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

interface LocationPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    guestCount?: string;
    partyType?: string;
    dateFrom?: string;
    dateTo?: string;
    dates?: string;
    startTime?: string;
    endTime?: string;
    drinkMode?: string;
    drinks?: string;
    services?: string;
    title?: string;
    resume?: string;
  }>;
}

function locationPageMetadata(
  location: Location,
  preview = false,
): Metadata {
  const where = location.zoneLabel
    ? `${location.city}, ${location.zoneLabel}`
    : location.city;
  return pageMetadata({
    title: location.name,
    description: `${location.name} a ${where}: ${location.description}`,
    path: `/location/${location.id}`,
    index: !preview,
    image: location.imageUrl
      ? {
          url: location.imageUrl,
          alt: `Foto di ${location.name}`,
        }
      : undefined,
  });
}

export async function generateMetadata({
  params,
}: LocationPageProps): Promise<Metadata> {
  if (await isDemoModeServer()) {
    return { title: "VibeUp" };
  }
  const { id } = await params;
  const publicLocation = await resolvePublicLocation(id);
  const location = publicLocation ?? (await resolvePreviewLocation(id));
  if (!location) notFound();
  return locationPageMetadata(location, !publicLocation);
}

export default async function LocationPage({
  params,
  searchParams,
}: LocationPageProps) {
  if (await isDemoModeServer()) {
    redirect("/demo?tab=explore&from=location");
  }
  const { id } = await params;
  const publicLocation = await resolvePublicLocation(id);
  const location = publicLocation ?? (await resolvePreviewLocation(id));
  if (!location) notFound();

  const initialQuoteContext = await searchParams;
  return (
    <LocationPageClient
      id={id}
      initialLocation={location}
      initialQuoteContext={initialQuoteContext}
      preview={!publicLocation}
    />
  );
}
