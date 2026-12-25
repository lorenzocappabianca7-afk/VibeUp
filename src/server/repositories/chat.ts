import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type ChatParticipantRole =
  | "user"
  | "venue_manager"
  | "dj"
  | "photographer"
  | "decorator"
  | "catering"
  | "security"
  | "other_provider"
  | "system";

export type ChatPartyStatus =
  | "pending"
  | "accepted"
  | "proposal"
  | "confirmed"
  | "declined";

export interface ChatInboxItem {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  unreadCount: number;
  locationId?: string;
  serviceId?: string;
  kind: "vendor";
  avatarUrl?: string;
  peerSubtitle?: string;
  partyTitle?: string;
  partyDate?: string;
  partyStatus?: ChatPartyStatus;
  requestId?: string;
  requestStatus?: string;
  guestCount?: number;
  startTime?: string;
  endTime?: string;
  viewerRole?: "user" | "provider";
}

export interface ChatThreadMessage {
  id: string;
  conversationId: string;
  sender: "me" | "them";
  body: string;
  createdAt: string;
  status?: "sent" | "delivered" | "read";
}

interface ConversationRow {
  id: string;
  user_participant_id: string;
  provider_participant_id: string;
  event_id: string;
  location_id: string;
  service_id: string;
  subject: string | null;
  last_message_at: string | null;
  updated_at: string;
  created_at: string;
}

interface ParticipantRow {
  id: string;
  app_user_id: string | null;
  role: ChatParticipantRole;
  display_name: string;
  location_id: string | null;
  service_id: string | null;
}

interface ListingMeta {
  id: string;
  owner_id: string | null;
  kind: string;
  category: string | null;
  name: string;
  cover_image_url: string | null;
}

interface RequestMeta {
  id: string;
  requester_id: string;
  requester_name: string;
  location_id: string;
  location_name: string;
  status: string;
  event_payload: {
    title?: string;
    date?: string;
    time?: string;
    endTime?: string;
    guestCount?: number;
    requestKind?: string;
    pendingService?: { id?: string; providerName?: string };
  } | null;
  updated_at: string;
}

interface ConversationAccess {
  conversation: ConversationRow;
  myParticipantId: string;
  role: "user" | "provider";
  userParticipant: ParticipantRow;
  providerParticipant: ParticipantRow;
}

function roleForCategory(category?: string): ChatParticipantRole {
  if (category === "dj") return "dj";
  if (category === "fotografo" || category === "photographer") return "photographer";
  if (category === "decorazioni" || category === "decorations") return "decorator";
  if (category === "locali" || category === "location") return "venue_manager";
  return "other_provider";
}

function partyStatusFromRequest(status: string): ChatPartyStatus {
  if (status === "pending_user_review_proposal") return "proposal";
  if (status === "pending_user_confirm" || status === "pending_deposit_payment") {
    return "accepted";
  }
  if (status === "confirmed") return "confirmed";
  if (status === "declined" || status === "cancelled" || status === "expired") {
    return "declined";
  }
  return "pending";
}

async function getListingMeta(listingId: string): Promise<ListingMeta | null> {
  if (!listingId) return null;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("listings")
    .select("id, owner_id, kind, category, name, cover_image_url")
    .eq("id", listingId)
    .maybeSingle();
  return (data as ListingMeta | null) ?? null;
}

async function listingOwnedByUser(
  userId: string,
  locationId?: string,
  serviceId?: string,
): Promise<boolean> {
  const listingId = locationId?.trim() || serviceId?.trim() || "";
  if (!listingId) return false;
  const listing = await getListingMeta(listingId);
  return Boolean(listing?.owner_id && listing.owner_id === userId);
}

export async function ensureUserParticipant(params: {
  userId: string;
  displayName: string;
}): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { data: existing } = await supabase
    .from("chat_participants")
    .select("id")
    .eq("app_user_id", params.userId)
    .eq("role", "user")
    .maybeSingle();

  if (existing?.id) return existing.id as string;

  const { data, error } = await supabase
    .from("chat_participants")
    .insert({
      app_user_id: params.userId,
      role: "user",
      display_name: params.displayName || "Utente VibeUp",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Impossibile creare partecipante utente.");
  }
  return data.id as string;
}

export async function ensureProviderParticipant(params: {
  displayName: string;
  locationId?: string;
  serviceId?: string;
  category?: string;
}): Promise<string> {
  const supabase = getSupabaseAdmin();
  const locationId = params.locationId?.trim() || null;
  const serviceId = params.serviceId?.trim() || null;
  const listing = await getListingMeta(locationId || serviceId || "");
  const role = roleForCategory(params.category || listing?.category || undefined);
  const ownerId = listing?.owner_id ?? null;

  let query = supabase
    .from("chat_participants")
    .select("id, app_user_id")
    .eq("role", role);
  if (locationId) query = query.eq("location_id", locationId);
  if (serviceId) query = query.eq("service_id", serviceId);

  const { data: existing } = await query.limit(1).maybeSingle();
  if (existing?.id) {
    if (ownerId && existing.app_user_id !== ownerId) {
      await supabase
        .from("chat_participants")
        .update({ app_user_id: ownerId, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
    }
    return existing.id as string;
  }

  const { data, error } = await supabase
    .from("chat_participants")
    .insert({
      app_user_id: ownerId,
      role,
      display_name: params.displayName || listing?.name || "Fornitore",
      location_id: locationId,
      service_id: serviceId,
      whatsapp_phone: null,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Impossibile creare partecipante provider.");
  }
  return data.id as string;
}

export async function ensureConversation(params: {
  userParticipantId: string;
  providerParticipantId: string;
  locationId?: string;
  serviceId?: string;
  subject?: string;
}): Promise<{ id: string; created: boolean }> {
  const supabase = getSupabaseAdmin();
  const locationId = params.locationId?.trim() || "";
  const serviceId = params.serviceId?.trim() || "";

  const { data: existing } = await supabase
    .from("chat_conversations")
    .select("id")
    .eq("user_participant_id", params.userParticipantId)
    .eq("provider_participant_id", params.providerParticipantId)
    .eq("event_id", "")
    .eq("location_id", locationId)
    .eq("service_id", serviceId)
    .maybeSingle();

  if (existing?.id) {
    return { id: existing.id as string, created: false };
  }

  const { data, error } = await supabase
    .from("chat_conversations")
    .insert({
      user_participant_id: params.userParticipantId,
      provider_participant_id: params.providerParticipantId,
      event_id: "",
      location_id: locationId,
      service_id: serviceId,
      subject: params.subject ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Impossibile creare conversazione.");
  }
  return { id: data.id as string, created: true };
}

export async function ensureChatForAvailabilityRequest(params: {
  requesterId: string;
  requesterName: string;
  locationId: string;
  locationName: string;
  serviceId?: string;
  serviceName?: string;
  category?: string;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const locationId = params.locationId.trim();
  const serviceId = params.serviceId?.trim() || "";
  if (!params.requesterId || (!locationId && !serviceId)) return;

  const userParticipantId = await ensureUserParticipant({
    userId: params.requesterId,
    displayName: params.requesterName,
  });
  const providerParticipantId = await ensureProviderParticipant({
    displayName: params.serviceName || params.locationName,
    locationId: serviceId ? undefined : locationId || undefined,
    serviceId: serviceId || undefined,
    category: params.category || (serviceId ? undefined : "locali"),
  });
  await ensureConversation({
    userParticipantId,
    providerParticipantId,
    locationId: serviceId ? undefined : locationId || undefined,
    serviceId: serviceId || undefined,
    subject: params.serviceName || params.locationName,
  });
}

export async function findConversationIdForRequest(params: {
  requesterId: string;
  locationId?: string;
  serviceId?: string;
}): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  const { data: userPart } = await supabase
    .from("chat_participants")
    .select("id")
    .eq("app_user_id", params.requesterId)
    .eq("role", "user")
    .maybeSingle();
  if (!userPart?.id) return null;

  let query = supabase
    .from("chat_conversations")
    .select("id")
    .eq("user_participant_id", userPart.id)
    .eq("event_id", "");
  if (params.serviceId) query = query.eq("service_id", params.serviceId);
  else query = query.eq("location_id", params.locationId || "");
  const { data } = await query.limit(1).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

async function conversationAlreadyExists(params: {
  requesterId: string;
  locationId?: string;
  serviceId?: string;
}) {
  const supabase = getSupabaseAdmin();
  const { data: userPart } = await supabase
    .from("chat_participants")
    .select("id")
    .eq("app_user_id", params.requesterId)
    .eq("role", "user")
    .maybeSingle();
  if (!userPart?.id) return false;

  let query = supabase
    .from("chat_conversations")
    .select("id")
    .eq("user_participant_id", userPart.id)
    .eq("event_id", "");
  if (params.serviceId) query = query.eq("service_id", params.serviceId);
  else query = query.eq("location_id", params.locationId || "");
  const { data } = await query.limit(1).maybeSingle();
  return Boolean(data?.id);
}

async function loadParticipant(id: string): Promise<ParticipantRow | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("chat_participants")
    .select("id, app_user_id, role, display_name, location_id, service_id")
    .eq("id", id)
    .maybeSingle();
  return (data as ParticipantRow | null) ?? null;
}

async function resolveConversationAccess(
  userId: string,
  conversationId: string,
  asRole?: "user" | "provider",
): Promise<ConversationAccess | null> {
  const supabase = getSupabaseAdmin();
  const { data: conversation } = await supabase
    .from("chat_conversations")
    .select(
      "id, user_participant_id, provider_participant_id, event_id, location_id, service_id, subject, last_message_at, updated_at, created_at",
    )
    .eq("id", conversationId)
    .maybeSingle();

  if (!conversation) return null;

  const userParticipant = await loadParticipant(
    conversation.user_participant_id as string,
  );
  const providerParticipant = await loadParticipant(
    conversation.provider_participant_id as string,
  );
  if (!userParticipant || !providerParticipant) return null;

  if (userParticipant.app_user_id === userId && asRole !== "provider") {
    return {
      conversation: conversation as ConversationRow,
      myParticipantId: userParticipant.id,
      role: "user",
      userParticipant,
      providerParticipant,
    };
  }

  const ownsListing = await listingOwnedByUser(
    userId,
    (conversation.location_id as string) || providerParticipant.location_id || "",
    (conversation.service_id as string) || providerParticipant.service_id || "",
  );

  if (providerParticipant.app_user_id === userId || ownsListing) {
    if (ownsListing && providerParticipant.app_user_id !== userId) {
      await supabase
        .from("chat_participants")
        .update({ app_user_id: userId, updated_at: new Date().toISOString() })
        .eq("id", providerParticipant.id);
    }
    return {
      conversation: conversation as ConversationRow,
      myParticipantId: providerParticipant.id,
      role: "provider",
      userParticipant,
      providerParticipant,
    };
  }

  return null;
}

async function latestRequestForConversation(params: {
  requesterId: string;
  locationId?: string;
  serviceId?: string;
}): Promise<RequestMeta | null> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("availability_requests")
    .select(
      "id, requester_id, requester_name, location_id, location_name, status, event_payload, updated_at",
    )
    .eq("requester_id", params.requesterId)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (params.locationId) {
    query = query.eq("location_id", params.locationId);
  }

  const { data } = await query;
  const rows = (data as RequestMeta[] | null) ?? [];
  const scoped = params.serviceId
    ? rows.filter(
        (row) => row.event_payload?.pendingService?.id === params.serviceId,
      )
    : rows;
  const open = scoped.find(
    (row) =>
      row.status !== "cancelled" &&
      row.status !== "declined" &&
      row.status !== "expired",
  );
  return open ?? scoped[0] ?? null;
}

async function unreadCountFor(
  conversationId: string,
  myParticipantId: string,
): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count } = await supabase
    .from("chat_messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .neq("sender_participant_id", myParticipantId)
    .is("read_at", null);
  return count ?? 0;
}

async function lastMessageFor(conversationId: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("chat_messages")
    .select("body, created_at, sender_participant_id")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(1);
  return data?.[0] ?? null;
}

async function enrichInboxItem(params: {
  conversation: ConversationRow;
  accessRole: "user" | "provider";
  myParticipantId: string;
  userParticipant: ParticipantRow;
  providerParticipant: ParticipantRow;
}): Promise<ChatInboxItem> {
  const listingId =
    params.conversation.location_id ||
    params.conversation.service_id ||
    params.providerParticipant.location_id ||
    params.providerParticipant.service_id ||
    "";
  const listing = listingId ? await getListingMeta(listingId) : null;
  const request = params.userParticipant.app_user_id
    ? await latestRequestForConversation({
        requesterId: params.userParticipant.app_user_id,
        locationId: params.conversation.location_id || undefined,
        serviceId: params.conversation.service_id || undefined,
      })
    : null;
  const last = await lastMessageFor(params.conversation.id);
  const unreadCount = await unreadCountFor(
    params.conversation.id,
    params.myParticipantId,
  );

  const payload = request?.event_payload;
  const title =
    params.accessRole === "provider"
      ? params.userParticipant.display_name ||
        request?.requester_name ||
        "Organizzatore"
      : listing?.name ||
        params.conversation.subject ||
        params.providerParticipant.display_name ||
        "Conversazione";

  const previewBody = (last?.body as string | undefined) || "";
  const preview = previewBody
    ? last?.sender_participant_id === params.myParticipantId
      ? `Tu: ${previewBody}`
      : previewBody
    : "Nessun messaggio ancora";

  return {
    id: params.conversation.id,
    title,
    preview,
    updatedAt:
      (last?.created_at as string | undefined) ||
      params.conversation.last_message_at ||
      params.conversation.updated_at ||
      params.conversation.created_at,
    unreadCount,
    locationId: params.conversation.location_id || undefined,
    serviceId: params.conversation.service_id || undefined,
    kind: "vendor",
    avatarUrl:
      params.accessRole === "user"
        ? listing?.cover_image_url || undefined
        : undefined,
    peerSubtitle:
      params.accessRole === "provider"
        ? listing?.name || request?.location_name || undefined
        : listing?.kind === "service"
          ? listing.category === "dj"
            ? "DJ"
            : listing.category === "fotografo"
              ? "Fotografo"
              : "Servizio"
          : "Di solito risponde in giornata",
    partyTitle: payload?.title || undefined,
    partyDate: payload?.date || undefined,
    partyStatus: request ? partyStatusFromRequest(request.status) : undefined,
    requestId: request?.id,
    requestStatus: request?.status,
    guestCount:
      typeof payload?.guestCount === "number" ? payload.guestCount : undefined,
    startTime: payload?.time || undefined,
    endTime: payload?.endTime || undefined,
    viewerRole: params.accessRole,
  };
}

async function backfillOrganizerConversations(userId: string) {
  const supabase = getSupabaseAdmin();
  const { data: requests } = await supabase
    .from("availability_requests")
    .select("requester_id, requester_name, location_id, location_name, event_payload")
    .eq("requester_id", userId)
    .limit(40);

  for (const row of requests ?? []) {
    const payload = row.event_payload as RequestMeta["event_payload"];
    const serviceId = payload?.pendingService?.id;
    const exists = await conversationAlreadyExists({
      requesterId: row.requester_id as string,
      locationId: (row.location_id as string) || "",
      serviceId,
    });
    if (exists) continue;
    try {
      await ensureChatForAvailabilityRequest({
        requesterId: row.requester_id as string,
        requesterName: (row.requester_name as string) || "Utente VibeUp",
        locationId: (row.location_id as string) || "",
        locationName: (row.location_name as string) || "Locale",
        serviceId,
        serviceName: payload?.pendingService?.providerName,
        category: serviceId ? undefined : "locali",
      });
    } catch (error) {
      console.error("[chat] backfill organizer conversation", error);
    }
  }
}

async function backfillProviderConversations(userId: string) {
  const supabase = getSupabaseAdmin();
  const { data: listings } = await supabase
    .from("listings")
    .select("id, kind, name, category")
    .eq("owner_id", userId);

  for (const listing of listings ?? []) {
    const listingId = listing.id as string;
    const { data: requests } = await supabase
      .from("availability_requests")
      .select("requester_id, requester_name, location_id, location_name, event_payload")
      .eq("location_id", listingId)
      .limit(40);

    const serviceRequests =
      listing.kind === "service"
        ? (
            await supabase
              .from("availability_requests")
              .select(
                "requester_id, requester_name, location_id, location_name, event_payload",
              )
              .limit(80)
          ).data?.filter((row) => {
            const payload = row.event_payload as RequestMeta["event_payload"];
            return payload?.pendingService?.id === listingId;
          }) ?? []
        : [];

    const rows = [...(requests ?? []), ...serviceRequests];
    for (const row of rows) {
      const payload = row.event_payload as RequestMeta["event_payload"];
      const serviceId =
        listing.kind === "service" ? listingId : payload?.pendingService?.id;
      const exists = await conversationAlreadyExists({
        requesterId: row.requester_id as string,
        locationId: (row.location_id as string) || listingId,
        serviceId,
      });
      if (exists) continue;
      try {
        await ensureChatForAvailabilityRequest({
          requesterId: row.requester_id as string,
          requesterName: (row.requester_name as string) || "Utente VibeUp",
          locationId: (row.location_id as string) || listingId,
          locationName: (row.location_name as string) || (listing.name as string),
          serviceId: listing.kind === "service" ? listingId : undefined,
          serviceName:
            listing.kind === "service" ? (listing.name as string) : undefined,
          category:
            listing.kind === "service"
              ? ((listing.category as string) ?? undefined)
              : "locali",
        });
      } catch (error) {
        console.error("[chat] backfill conversation", error);
      }
    }
  }
}

export async function listInboxForUser(
  userId: string,
  asRole?: "user" | "provider",
): Promise<ChatInboxItem[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = getSupabaseAdmin();

  await backfillOrganizerConversations(userId);
  await backfillProviderConversations(userId);

  const { data: myParts } = await supabase
    .from("chat_participants")
    .select("id, app_user_id, role, display_name, location_id, service_id")
    .eq("app_user_id", userId);

  const participants = (myParts as ParticipantRow[] | null) ?? [];
  const userPartIds = participants
    .filter((row) => row.role === "user")
    .map((row) => row.id);
  const providerPartIds = participants
    .filter((row) => row.role !== "user")
    .map((row) => row.id);

  const conversations: ConversationRow[] = [];
  if (userPartIds.length > 0) {
    const { data, error } = await supabase
      .from("chat_conversations")
      .select(
        "id, user_participant_id, provider_participant_id, event_id, location_id, service_id, subject, last_message_at, updated_at, created_at",
      )
      .in("user_participant_id", userPartIds)
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(50);
    if (error) {
      console.error("[chat] listInboxForUser user", error.message);
    } else {
      conversations.push(...((data as ConversationRow[] | null) ?? []));
    }
  }

  if (providerPartIds.length > 0) {
    const { data, error } = await supabase
      .from("chat_conversations")
      .select(
        "id, user_participant_id, provider_participant_id, event_id, location_id, service_id, subject, last_message_at, updated_at, created_at",
      )
      .in("provider_participant_id", providerPartIds)
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(50);
    if (error) {
      console.error("[chat] listInboxForUser provider", error.message);
    } else {
      conversations.push(...((data as ConversationRow[] | null) ?? []));
    }
  }

  const unique = new Map<string, ConversationRow>();
  for (const conversation of conversations) {
    unique.set(conversation.id, conversation);
  }

  const items: ChatInboxItem[] = [];
  for (const conversation of unique.values()) {
    const userParticipant = await loadParticipant(conversation.user_participant_id);
    const providerParticipant = await loadParticipant(
      conversation.provider_participant_id,
    );
    if (!userParticipant || !providerParticipant) continue;

    const accessRole: "user" | "provider" =
      asRole === "provider"
        ? "provider"
        : asRole === "user"
          ? "user"
          : userParticipant.app_user_id === userId
            ? "user"
            : "provider";
    if (asRole === "user" && userParticipant.app_user_id !== userId) continue;
    if (
      asRole === "provider" &&
      providerParticipant.app_user_id !== userId &&
      !(await listingOwnedByUser(
        userId,
        conversation.location_id || providerParticipant.location_id || "",
        conversation.service_id || providerParticipant.service_id || "",
      ))
    ) {
      continue;
    }
    const myParticipantId =
      accessRole === "user" ? userParticipant.id : providerParticipant.id;

    items.push(
      await enrichInboxItem({
        conversation,
        accessRole,
        myParticipantId,
        userParticipant,
        providerParticipant,
      }),
    );
  }

  return items.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
}

export async function listMessagesForUser(params: {
  userId: string;
  conversationId: string;
  asRole?: "user" | "provider";
}): Promise<ChatThreadMessage[]> {
  const access = await resolveConversationAccess(
    params.userId,
    params.conversationId,
    params.asRole,
  );
  if (!access) {
    throw new Error("Conversazione non autorizzata.");
  }

  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  await supabase
    .from("chat_messages")
    .update({ read_at: now })
    .eq("conversation_id", params.conversationId)
    .neq("sender_participant_id", access.myParticipantId)
    .is("read_at", null);

  const { data: messages, error } = await supabase
    .from("chat_messages")
    .select(
      "id, conversation_id, sender_participant_id, direction, body, created_at, delivered_at, read_at",
    )
    .eq("conversation_id", params.conversationId)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error || !messages) {
    console.error("[chat] listMessagesForUser", error?.message);
    return [];
  }

  return messages.map((message) => {
    const isMe = message.sender_participant_id === access.myParticipantId;
    return {
      id: message.id as string,
      conversationId: message.conversation_id as string,
      sender: isMe ? ("me" as const) : ("them" as const),
      body: message.body as string,
      createdAt: message.created_at as string,
      status: message.read_at
        ? ("read" as const)
        : message.delivered_at
          ? ("delivered" as const)
          : ("sent" as const),
    };
  });
}

export async function sendInAppMessage(params: {
  userId: string;
  conversationId: string;
  body: string;
  asRole?: "user" | "provider";
}): Promise<ChatThreadMessage> {
  const access = await resolveConversationAccess(
    params.userId,
    params.conversationId,
    params.asRole,
  );
  if (!access) {
    throw new Error("Mittente non autorizzato.");
  }

  const supabase = getSupabaseAdmin();
  const now = new Date().toISOString();
  const senderRole =
    access.role === "user" ? "user" : access.providerParticipant.role;
  const { data: message, error } = await supabase
    .from("chat_messages")
    .insert({
      conversation_id: params.conversationId,
      sender_participant_id: access.myParticipantId,
      sender_role: senderRole,
      direction: access.role === "user" ? "outbound" : "inbound",
      channel: "web_app",
      body: params.body,
      delivered_at: now,
    })
    .select("id, conversation_id, body, created_at, delivered_at, read_at")
    .single();

  if (error || !message) {
    throw new Error(error?.message ?? "Invio messaggio fallito.");
  }

  await supabase
    .from("chat_conversations")
    .update({ last_message_at: now, updated_at: now })
    .eq("id", params.conversationId);

  return {
    id: message.id as string,
    conversationId: message.conversation_id as string,
    sender: "me",
    body: message.body as string,
    createdAt: message.created_at as string,
    status: "delivered",
  };
}
