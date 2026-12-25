import { isListedAdminEmail } from "@/lib/admin-access";
import { isDemoModeServer } from "@/lib/demo/mode.server";
import { getLocationById } from "@/lib/location";
import {
  getServiceProviderById,
  type ServiceProvider,
} from "@/lib/mock/service-providers";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  catalogRowToLocation,
  catalogRowToService,
  getCatalogListingById,
  getPublishedCatalogListingById,
} from "@/server/repositories/catalog";
import type { Location } from "@/types/location";

export async function resolvePublicLocation(
  id: string,
): Promise<Location | null> {
  if (await isDemoModeServer()) {
    const mock = getLocationById(id);
    if (mock) return mock;
  }

  const row = await getPublishedCatalogListingById(id);
  return row ? catalogRowToLocation(row) : null;
}

export async function resolvePreviewLocation(
  id: string,
): Promise<Location | null> {
  const published = await resolvePublicLocation(id);
  if (published) return published;

  const row = await getCatalogListingById(id);
  if (!row || row.kind !== "location" || row.status === "published") {
    return null;
  }

  try {
    const supabase = await getSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const isOwner = Boolean(row.owner_id && row.owner_id === user.id);
    const isAdmin = isListedAdminEmail(user.email);
    if (!isOwner && !isAdmin) return null;
    return catalogRowToLocation(row);
  } catch {
    return null;
  }
}

export async function resolvePublicService(
  id: string,
): Promise<ServiceProvider | null> {
  if (await isDemoModeServer()) {
    const mock = getServiceProviderById(id);
    if (mock) return mock;
  }

  const row = await getPublishedCatalogListingById(id);
  return row ? catalogRowToService(row) : null;
}
