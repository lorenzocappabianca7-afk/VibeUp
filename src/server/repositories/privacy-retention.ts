import { LISTING_MEDIA_BUCKET } from "@/lib/storage/listing-media";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { purgeWaitlistRetention } from "@/server/repositories/waitlist";

const LAUNCH_AT = new Date("2027-01-01T00:00:00+01:00");
const COMMUNITY_INACTIVE_AFTER = new Date("2029-01-01T00:00:00+01:00");
const SECURITY_LOG_MS = 365 * 24 * 60 * 60 * 1000;

function admin() {
  if (!isSupabaseConfigured()) return null;
  return getSupabaseAdmin();
}

export async function deleteListingsCompletely(listingIds: string[]) {
  const client = admin();
  if (!client || listingIds.length === 0) return;
  await deleteListingMediaFiles(listingIds);
  await client.from("listing_google_events").delete().in("listing_id", listingIds);
  await client.from("listing_google_busy_dates").delete().in("listing_id", listingIds);
  await client.from("listing_blocked_dates").delete().in("listing_id", listingIds);
  await client.from("listing_calendar_feeds").delete().in("listing_id", listingIds);
  await client.from("provider_calendars").delete().in("provider_id", listingIds);
  await client
    .from("provider_calendar_reservations")
    .delete()
    .in("provider_id", listingIds);
  const { error } = await client.from("listings").delete().in("id", listingIds);
  if (error) throw new Error(error.message);
}

async function deleteListingMediaFiles(listingIds: string[]) {
  if (listingIds.length === 0) return;
  const client = admin();
  if (!client) return;
  const { data } = await client
    .from("listing_media")
    .select("storage_path")
    .in("listing_id", listingIds);
  const paths = (data ?? [])
    .map((row) => String(row.storage_path ?? ""))
    .filter((path) => path && !path.startsWith("http"));
  if (paths.length === 0) return;
  await client.storage.from(LISTING_MEDIA_BUCKET).remove(paths);
}

/** Removes listings, calendars and chat left behind after an account is gone. */
export async function purgeOrphanAccountData() {
  const client = admin();
  if (!client) return null;

  const { data: listings, error: listingError } = await client
    .from("listings")
    .select("id")
    .is("owner_id", null);
  if (listingError) throw new Error(listingError.message);
  const listingIds = (listings ?? []).map((row) => String(row.id));

  if (listingIds.length > 0) {
    await deleteListingsCompletely(listingIds);
  }

  const { data: profiles, error: profileError } = await client
    .from("profiles")
    .select("id");
  if (profileError) throw new Error(profileError.message);
  const liveIds = new Set((profiles ?? []).map((row) => String(row.id)));

  const { data: participants, error: participantError } = await client
    .from("chat_participants")
    .select("id, app_user_id")
    .not("app_user_id", "is", null);
  if (participantError) throw new Error(participantError.message);
  const orphanParticipants = (participants ?? [])
    .filter((row) => row.app_user_id && !liveIds.has(String(row.app_user_id)))
    .map((row) => String(row.id));
  if (orphanParticipants.length > 0) {
    const { error } = await client
      .from("chat_participants")
      .delete()
      .in("id", orphanParticipants);
    if (error) throw new Error(error.message);
  }

  return {
    orphanListings: listingIds.length,
    orphanChatParticipants: orphanParticipants.length,
  };
}

async function purgeInactiveCommunitySignups(now: Date) {
  const client = admin();
  if (!client) return 0;
  if (now < COMMUNITY_INACTIVE_AFTER) return 0;

  const { data: profiles, error: profileError } = await client
    .from("profiles")
    .select("email");
  if (profileError) throw new Error(profileError.message);
  const activeEmails = new Set(
    (profiles ?? [])
      .map((row) => String(row.email ?? "").trim().toLowerCase())
      .filter(Boolean),
  );

  const { data: signups, error } = await client
    .from("waitlist_signups")
    .select("id, email")
    .not("email_verified_at", "is", null);
  if (error) throw new Error(error.message);

  const staleIds = (signups ?? [])
    .filter((row) => !activeEmails.has(String(row.email ?? "").trim().toLowerCase()))
    .map((row) => String(row.id));
  if (staleIds.length === 0) return 0;

  const { error: deleteError } = await client
    .from("waitlist_signups")
    .delete()
    .in("id", staleIds);
  if (deleteError) throw new Error(deleteError.message);
  return staleIds.length;
}

async function purgeSecurityLogs(now: Date) {
  const client = admin();
  if (!client) return { loginTokens: 0 };
  const cutoff = new Date(now.getTime() - SECURITY_LOG_MS).toISOString();

  // Login tokens are technical security records. consent_log is consent proof
  // and is deleted only with the related signup (ON DELETE CASCADE).
  const tokens = await client
    .from("email_login_tokens")
    .delete()
    .lt("created_at", cutoff)
    .select("id");
  if (tokens.error) throw new Error(tokens.error.message);

  return {
    loginTokens: tokens.data?.length ?? 0,
  };
}

/** Daily privacy cleanup. Safe to run more than once. */
export async function purgePrivacyRetention(now = new Date()) {
  const waitlist = await purgeWaitlistRetention();
  if (!waitlist) return null;
  const orphans = await purgeOrphanAccountData();
  const inactiveCommunity = await purgeInactiveCommunitySignups(now);
  const security = await purgeSecurityLogs(now);
  return {
    ...waitlist,
    orphanListings: orphans?.orphanListings ?? 0,
    orphanChatParticipants: orphans?.orphanChatParticipants ?? 0,
    inactiveCommunity,
    ...security,
  };
}

export const PRIVACY_RETENTION = {
  launchAt: LAUNCH_AT,
  communityInactiveAfter: COMMUNITY_INACTIVE_AFTER,
  securityLogMs: SECURITY_LOG_MS,
} as const;
