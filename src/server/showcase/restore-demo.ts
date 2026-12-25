import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  SHOWCASE_BOOKING_ID,
  SHOWCASE_LISTING_ID,
  SHOWCASE_LISTING_NAME,
  SHOWCASE_REQUEST_IDS,
} from "@/lib/showcase-demo";

const HELD_UNTIL = "2027-04-30T21:59:59+00:00";
const CREATED_AT = "2026-12-25T09:22:35.390477+00:00";

const REQUEST_PAYLOADS = {
  [SHOWCASE_REQUEST_IDS[0]]: {
    city: "Torino",
    date: "2027-01-16",
    time: "20:30",
    title: "Compleanno di Giulia",
    endTime: "01:30",
    services: [],
    totalCost: 2400,
    guestCount: 90,
    locationId: SHOWCASE_LISTING_ID,
    description: "Festa di compleanno in villa, cena in giardino e musica dopo.",
    requestKind: "location",
    locationName: SHOWCASE_LISTING_NAME,
    depositAmount: 720,
  },
  [SHOWCASE_REQUEST_IDS[1]]: {
    city: "Torino",
    date: "2027-02-13",
    time: "20:00",
    title: "Festa di Marco",
    endTime: "01:00",
    services: [],
    totalCost: 7440,
    guestCount: 120,
    locationId: SHOWCASE_LISTING_ID,
    description: "Serata con buffet e sala interna, in attesa di conferma ospite.",
    requestKind: "location",
    locationName: SHOWCASE_LISTING_NAME,
    depositAmount: 2232,
  },
  [SHOWCASE_REQUEST_IDS[2]]: {
    city: "Torino",
    date: "2027-03-20",
    time: "19:30",
    title: "Diciottesimo di Elena",
    endTime: "01:30",
    services: [],
    totalCost: 9050,
    guestCount: 150,
    locationId: SHOWCASE_LISTING_ID,
    description: "Festa confermata: buffet, DJ e giardino in esclusiva.",
    requestKind: "location",
    locationName: SHOWCASE_LISTING_NAME,
    depositAmount: 2715,
  },
} as const;

const REQUEST_RESETS = [
  {
    id: SHOWCASE_REQUEST_IDS[0],
    requester_id: "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a21",
    requester_name: "Giulia Fontanesi Demo",
    status: "pending_manager",
    manager_decision: null,
    manager_responded_at: null,
    confirmation_deadline: null,
    confirmation_reminder_sent_at: null,
    event_date: "2027-01-16",
  },
  {
    id: SHOWCASE_REQUEST_IDS[1],
    requester_id: "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a22",
    requester_name: "Marco Bellandi Demo",
    status: "pending_user_confirm",
    manager_decision: "accept",
    manager_responded_at: "2026-12-20T10:00:00+00:00",
    confirmation_deadline: HELD_UNTIL,
    confirmation_reminder_sent_at: "2026-12-25T09:00:00+00:00",
    event_date: "2027-02-13",
  },
  {
    id: SHOWCASE_REQUEST_IDS[2],
    requester_id: "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a23",
    requester_name: "Elena Riva Demo",
    status: "confirmed",
    manager_decision: "accept",
    manager_responded_at: "2026-12-18T16:00:00+00:00",
    confirmation_deadline: null,
    confirmation_reminder_sent_at: null,
    event_date: "2027-03-20",
  },
] as const;

export async function restoreShowcaseDemoData() {
  const admin = getSupabaseAdmin();
  const listing = await admin
    .from("listings")
    .select("id, name")
    .eq("id", SHOWCASE_LISTING_ID)
    .maybeSingle();
  if (!listing.data || listing.data.name !== SHOWCASE_LISTING_NAME) {
    return { ok: false as const, error: "Locale vetrina non trovato." };
  }

  const existing = await admin
    .from("availability_requests")
    .select("id, response_token, response_token_expires_at")
    .eq("listing_id", SHOWCASE_LISTING_ID);
  const demoIds = new Set<string>(SHOWCASE_REQUEST_IDS);
  const extraIds = (existing.data ?? [])
    .map((row) => String(row.id))
    .filter((id) => !demoIds.has(id));
  const tokenById = new Map(
    (existing.data ?? []).map((row) => [
      String(row.id),
      {
        token: String(row.response_token ?? ""),
        expires: String(row.response_token_expires_at ?? HELD_UNTIL),
      },
    ]),
  );

  const requestIds = [...SHOWCASE_REQUEST_IDS, ...extraIds];
  const bookings = await admin
    .from("bookings")
    .select("*")
    .or(
      `id.eq.${SHOWCASE_BOOKING_ID},availability_request_id.in.(${requestIds.join(",")})`,
    );
  const bookingRows = bookings.data ?? [];
  const bookingIds = bookingRows.map((row) => String(row.id));
  const confirmedBooking =
    bookingRows.find((row) => String(row.id) === SHOWCASE_BOOKING_ID) ?? null;

  if (bookingIds.length > 0) {
    await admin.from("booking_payments").delete().in("booking_id", bookingIds);
    await admin.from("bookings").delete().in("id", bookingIds);
  }
  await admin.from("slot_holds").delete().in("request_id", requestIds);
  if (requestIds.length > 0) {
    await admin.from("availability_requests").delete().in("id", requestIds);
  }

  const inserts = REQUEST_RESETS.map((row) => {
    const saved = tokenById.get(row.id);
    return {
      id: row.id,
      status: row.status,
      requester_id: row.requester_id,
      requester_name: row.requester_name,
      requester_email: null,
      location_id: SHOWCASE_LISTING_ID,
      listing_id: SHOWCASE_LISTING_ID,
      location_name: SHOWCASE_LISTING_NAME,
      event_payload: REQUEST_PAYLOADS[row.id],
      created_at: CREATED_AT,
      manager_decision: row.manager_decision,
      manager_note: null,
      manager_proposed_dates: null,
      manager_proposed_price: null,
      manager_responded_at: row.manager_responded_at,
      response_token: saved?.token || undefined,
      response_token_expires_at: saved?.expires || HELD_UNTIL,
      response_token_used_at: null,
      admin_reviewed_by: null,
      admin_reviewed_at: null,
      admin_note: null,
      user_selected_date: null,
      user_selected_price: null,
      confirmation_deadline: row.confirmation_deadline,
      confirmation_reminder_sent_at: row.confirmation_reminder_sent_at,
      stripe_checkout_session_id: null,
      stripe_payment_intent_id: null,
      deposit_payment_status: null,
      status_before_payment: null,
    };
  });
  const inserted = await admin.from("availability_requests").insert(inserts);
  if (inserted.error) {
    return { ok: false as const, error: "Non sono riuscito a ripristinare le richieste demo." };
  }

  const holds = REQUEST_RESETS.map((row) => ({
    location_id: SHOWCASE_LISTING_ID,
    listing_id: SHOWCASE_LISTING_ID,
    event_date: row.event_date,
    request_id: row.id,
    held_until: HELD_UNTIL,
  }));
  const holdInsert = await admin.from("slot_holds").insert(holds);
  if (holdInsert.error) {
    return { ok: false as const, error: "Non sono riuscito a ripristinare le date demo." };
  }

  if (confirmedBooking) {
    const bookingInsert = await admin.from("bookings").insert({
      ...confirmedBooking,
      status: "confirmed",
      event_date: "2027-03-20",
      availability_request_id: SHOWCASE_REQUEST_IDS[2],
      listing_id: SHOWCASE_LISTING_ID,
      location_id: SHOWCASE_LISTING_ID,
    });
    if (bookingInsert.error) {
      return { ok: false as const, error: "Non sono riuscito a ripristinare la festa confermata." };
    }
  }

  const conversations = await admin
    .from("chat_conversations")
    .select("id")
    .eq("location_id", SHOWCASE_LISTING_ID);
  const conversationIds = (conversations.data ?? []).map((row) => String(row.id));
  if (conversationIds.length > 0) {
    await admin.from("chat_messages").delete().in("conversation_id", conversationIds);
  }

  return { ok: true as const };
}
