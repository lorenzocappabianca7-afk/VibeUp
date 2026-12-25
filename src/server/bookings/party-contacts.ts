import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  isShowcaseListingId,
  SHOWCASE_DEMO_CONTACTS,
} from "@/lib/showcase-demo";
import { resolveManagerNotifyTarget } from "@/server/notifications/availability-request-notify";

export type PartyContactCard = {
  confirmed: boolean;
  demo: boolean;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
};

const emptyCard = (confirmed = false): PartyContactCard => ({
  confirmed,
  demo: false,
  name: "",
  phone: null,
  email: null,
  address: null,
});

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed || null;
}

async function listingOwnerId(listingId: string | null, locationId: string | null) {
  const supabase = getSupabaseAdmin();
  const id = listingId || locationId;
  if (!id) return null;
  const { data } = await supabase
    .from("listings")
    .select("owner_id, name, address, city")
    .eq("id", id)
    .maybeSingle();
  return data ?? null;
}

export async function getPartyContactsForRequest(params: {
  requestId: string;
  viewerId: string;
}): Promise<
  | { ok: true; role: "guest" | "manager"; contact: PartyContactCard }
  | { ok: false; error: string; status: number }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase non configurato.", status: 503 };
  }

  const supabase = getSupabaseAdmin();
  const { data: request } = await supabase
    .from("availability_requests")
    .select(
      "id, status, requester_id, requester_name, requester_email, listing_id, location_id, location_name, event_payload",
    )
    .eq("id", params.requestId)
    .maybeSingle();

  if (!request) {
    return { ok: false, error: "Richiesta non trovata.", status: 404 };
  }
  if (request.status !== "confirmed") {
    return { ok: true, role: "guest", contact: emptyCard(false) };
  }

  const listingId =
    typeof request.listing_id === "string" ? request.listing_id : null;
  const locationId =
    typeof request.location_id === "string" ? request.location_id : null;
  const listing = await listingOwnerId(listingId, locationId);
  const ownerId =
    listing && typeof listing.owner_id === "string" ? listing.owner_id : null;
  const isGuest = request.requester_id === params.viewerId;
  const isManager = Boolean(ownerId && ownerId === params.viewerId);
  if (!isGuest && !isManager) {
    return { ok: false, error: "Non autorizzato.", status: 403 };
  }

  const payload =
    request.event_payload && typeof request.event_payload === "object"
      ? (request.event_payload as { contactShareConsent?: boolean })
      : {};
  if (payload.contactShareConsent !== true) {
    const { data: consent } = await supabase
      .from("consent_log")
      .select("id")
      .eq("user_id", request.requester_id)
      .eq("kind", "contact_share")
      .eq("granted", true)
      .limit(1)
      .maybeSingle();
    if (!consent) {
      return { ok: true, role: isManager ? "manager" : "guest", contact: emptyCard(true) };
    }
  }

  const showcaseId = listingId || locationId || "";
  if (isShowcaseListingId(showcaseId)) {
    if (isManager) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, phone, email")
        .eq("id", request.requester_id)
        .maybeSingle();
      return {
        ok: true,
        role: "manager",
        contact: {
          confirmed: true,
          demo: true,
          name:
            clean(profile?.display_name) ||
            clean(request.requester_name) ||
            "Ospite",
          phone: clean(profile?.phone),
          email: clean(profile?.email) || clean(request.requester_email),
          address: null,
        },
      };
    }
    return {
      ok: true,
      role: "guest",
      contact: {
        confirmed: true,
        demo: true,
        name: clean(request.location_name) || clean(listing?.name) || "Locale",
        phone: SHOWCASE_DEMO_CONTACTS.phone,
        email: SHOWCASE_DEMO_CONTACTS.email,
        address: SHOWCASE_DEMO_CONTACTS.address,
      },
    };
  }

  if (isManager) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, phone, email")
      .eq("id", request.requester_id)
      .maybeSingle();
    return {
      ok: true,
      role: "manager",
      contact: {
        confirmed: true,
        demo: false,
        name:
          clean(profile?.display_name) ||
          clean(request.requester_name) ||
          "Ospite",
        phone: clean(profile?.phone),
        email: clean(profile?.email) || clean(request.requester_email),
        address: null,
      },
    };
  }

  const manager = await resolveManagerNotifyTarget({
    locationId: locationId || "",
    listingId,
  });
  let phone = manager?.whatsappNumber?.trim() || null;
  let email = manager?.email?.trim() || null;
  if (ownerId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("phone, email, notification_whatsapp_number, notification_email")
      .eq("id", ownerId)
      .maybeSingle();
    phone =
      phone ||
      clean(profile?.notification_whatsapp_number) ||
      clean(profile?.phone);
    email =
      email || clean(profile?.notification_email) || clean(profile?.email);
  }

  const address = clean(listing?.address);
  const city = clean(listing?.city);
  const addressParts = [address, city].filter(
    (part, index, list) =>
      Boolean(part) &&
      (index === 0 || !list[0]?.toLowerCase().includes(part!.toLowerCase())),
  );

  return {
    ok: true,
    role: "guest",
    contact: {
      confirmed: true,
      demo: false,
      name: clean(request.location_name) || clean(listing?.name) || "Locale",
      phone,
      email,
      address: addressParts.join(", ") || null,
    },
  };
}

export async function findConfirmedRequestIdForParty(params: {
  viewerId: string;
  requestId?: string | null;
  eventId?: string | null;
  locationId?: string | null;
}): Promise<string | null> {
  if (!isSupabaseConfigured()) return params.requestId ?? null;
  const supabase = getSupabaseAdmin();
  if (params.eventId) {
    const { data: booking } = await supabase
      .from("bookings")
      .select("availability_request_id, organizer_id")
      .eq("id", params.eventId)
      .maybeSingle();
    if (
      booking &&
      booking.organizer_id === params.viewerId &&
      typeof booking.availability_request_id === "string"
    ) {
      return booking.availability_request_id;
    }
  }
  if (params.requestId) return params.requestId;
  if (params.locationId) {
    const { data: request } = await supabase
      .from("availability_requests")
      .select("id")
      .eq("requester_id", params.viewerId)
      .eq("location_id", params.locationId)
      .eq("status", "confirmed")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (typeof request?.id === "string") return request.id;
  }
  return null;
}
