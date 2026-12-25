import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { showcaseVenueById, type ShowcaseVenue } from "@/lib/showcase-demo";

const HELD_UNTIL = "2027-04-30T21:59:59+00:00";
const CREATED_AT = "2026-12-25T09:22:35.390477+00:00";

function requestPayloads(venue: ShowcaseVenue) {
  return {
    [venue.requestIds[0]]: {
      city: "Torino",
      date: "2027-01-16",
      time: "20:30",
      title: "Compleanno di Giulia",
      endTime: "01:30",
      services: [],
      totalCost: 2400,
      guestCount: 90,
      locationId: venue.listingId,
      description: "Festa di compleanno in villa, cena in giardino e musica dopo.",
      requestKind: "location",
      locationName: venue.listingName,
      depositAmount: 720,
    },
    [venue.requestIds[1]]: {
      city: "Torino",
      date: "2027-02-13",
      time: "20:00",
      title: "Festa di Marco",
      endTime: "01:00",
      services: [],
      totalCost: 7440,
      guestCount: 120,
      locationId: venue.listingId,
      description: "Serata con buffet e sala interna, in attesa di conferma ospite.",
      requestKind: "location",
      locationName: venue.listingName,
      depositAmount: 2232,
    },
    [venue.requestIds[2]]: {
      city: "Torino",
      date: "2027-03-20",
      time: "19:30",
      title: "Diciottesimo di Elena",
      endTime: "01:30",
      services: [],
      totalCost: 9050,
      guestCount: 150,
      locationId: venue.listingId,
      description: "Festa confermata: buffet, DJ e giardino in esclusiva.",
      requestKind: "location",
      locationName: venue.listingName,
      depositAmount: 2715,
    },
  } as const;
}

function requestResets(venue: ShowcaseVenue) {
  return [
    {
      id: venue.requestIds[0],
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
      id: venue.requestIds[1],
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
      id: venue.requestIds[2],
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
}

export async function restoreShowcaseDemoData(listingId: string) {
  const venue = showcaseVenueById(listingId);
  if (!venue) {
    return { ok: false as const, error: "Locale vetrina non trovato." };
  }

  const admin = getSupabaseAdmin();
  const listing = await admin
    .from("listings")
    .select("id, name")
    .eq("id", venue.listingId)
    .maybeSingle();
  if (!listing.data || listing.data.name !== venue.listingName) {
    return { ok: false as const, error: "Locale vetrina non trovato." };
  }

  const existing = await admin
    .from("availability_requests")
    .select("id, response_token, response_token_expires_at")
    .eq("listing_id", venue.listingId);
  const demoIds = new Set<string>(venue.requestIds);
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

  const requestIds = [...venue.requestIds, ...extraIds];
  const bookings = await admin
    .from("bookings")
    .select("*")
    .or(
      `id.eq.${venue.bookingId},availability_request_id.in.(${requestIds.join(",")})`,
    );
  const bookingRows = bookings.data ?? [];
  const bookingIds = bookingRows.map((row) => String(row.id));
  const confirmedBooking =
    bookingRows.find((row) => String(row.id) === venue.bookingId) ?? null;

  if (bookingIds.length > 0) {
    await admin.from("booking_payments").delete().in("booking_id", bookingIds);
    await admin.from("bookings").delete().in("id", bookingIds);
  }
  await admin.from("slot_holds").delete().in("request_id", requestIds);
  if (requestIds.length > 0) {
    await admin.from("availability_requests").delete().in("id", requestIds);
  }

  const payloads = requestPayloads(venue);
  const resets = requestResets(venue);
  const inserts = resets.map((row) => {
    const saved = tokenById.get(row.id);
    return {
      id: row.id,
      status: row.status,
      requester_id: row.requester_id,
      requester_name: row.requester_name,
      requester_email: null,
      location_id: venue.listingId,
      listing_id: venue.listingId,
      location_name: venue.listingName,
      event_payload: payloads[row.id],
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

  const holds = resets.map((row) => ({
    location_id: venue.listingId,
    listing_id: venue.listingId,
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
      availability_request_id: venue.requestIds[2],
      listing_id: venue.listingId,
      location_id: venue.listingId,
      location_name: venue.listingName,
    });
    if (bookingInsert.error) {
      return { ok: false as const, error: "Non sono riuscito a ripristinare la festa confermata." };
    }
  }

  const conversations = await admin
    .from("chat_conversations")
    .select("id, user_participant_id")
    .eq("location_id", venue.listingId);
  const conversationRows = conversations.data ?? [];
  const conversationIds = conversationRows.map((row) => String(row.id));
  if (conversationIds.length > 0) {
    await admin.from("chat_messages").delete().in("conversation_id", conversationIds);
  }

  const demoRequesterIds = new Set([
    "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a21",
    "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a22",
    "7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a23",
  ]);
  const participantIds = conversationRows
    .map((row) => String(row.user_participant_id ?? ""))
    .filter(Boolean);
  if (participantIds.length > 0) {
    const participants = await admin
      .from("chat_participants")
      .select("id, app_user_id")
      .in("id", participantIds);
    const trialConversationIds = conversationRows
      .filter((row) => {
        const participant = (participants.data ?? []).find(
          (item) => String(item.id) === String(row.user_participant_id),
        );
        const userId = String(participant?.app_user_id ?? "");
        return Boolean(userId) && !demoRequesterIds.has(userId);
      })
      .map((row) => String(row.id));
    if (trialConversationIds.length > 0) {
      await admin.from("chat_messages").delete().in("conversation_id", trialConversationIds);
      await admin.from("chat_conversations").delete().in("id", trialConversationIds);
    }
  }

  return { ok: true as const };
}
