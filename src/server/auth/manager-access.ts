import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isListedAdminEmail } from "@/lib/admin-access";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function findProfileByEmail(email: string) {
  const admin = getSupabaseAdmin();
  const cleaned = normalizeEmail(email);
  const { data } = await admin
    .from("profiles")
    .select("id, email, role")
    .ilike("email", cleaned)
    .maybeSingle();
  if (!data?.id) return null;
  return {
    id: String(data.id),
    email: String(data.email ?? cleaned),
    role: String(data.role ?? "consumer"),
  };
}

export async function applyManagerAssignment(input: {
  listingId: string;
  email: string;
}) {
  const admin = getSupabaseAdmin();
  const email = normalizeEmail(input.email);
  const listingId = input.listingId.trim();
  if (!listingId || !email.includes("@")) {
    return { ok: false as const, error: "Dati non validi." };
  }

  const { data: listing } = await admin
    .from("listings")
    .select("id, name")
    .eq("id", listingId)
    .maybeSingle();
  if (!listing?.id) {
    return { ok: false as const, error: "Locale non trovato." };
  }

  const profile = await findProfileByEmail(email);
  if (!profile) {
    const { error } = await admin.from("pending_manager_assignments").upsert(
      {
        email,
        listing_id: listingId,
        created_at: new Date().toISOString(),
      },
      { onConflict: "email" },
    );
    if (error) {
      return { ok: false as const, error: "Non riesco a salvare l’assegnazione." };
    }
    return {
      ok: true as const,
      pending: true as const,
      listingName: String(listing.name ?? ""),
    };
  }

  if (!isListedAdminEmail(profile.email) && profile.role !== "admin") {
    const { error: roleError } = await admin
      .from("profiles")
      .update({ role: "business" })
      .eq("id", profile.id);
    if (roleError) {
      return { ok: false as const, error: "Non riesco ad aggiornare il ruolo." };
    }
  }

  const { error: ownerError } = await admin
    .from("listings")
    .update({ owner_id: profile.id })
    .eq("id", listingId);
  if (ownerError) {
    return { ok: false as const, error: "Non riesco a collegare il locale." };
  }

  await admin.from("pending_manager_assignments").delete().eq("email", email);
  await admin
    .from("venue_access_requests")
    .update({ status: "approved" })
    .eq("email", email)
    .eq("status", "pending");

  return {
    ok: true as const,
    pending: false as const,
    listingName: String(listing.name ?? ""),
    userId: profile.id,
  };
}

export async function applyPendingManagerAssignment(
  userId: string,
  email: string | null | undefined,
) {
  const cleaned = normalizeEmail(email ?? "");
  if (!userId || !cleaned.includes("@")) return;

  const admin = getSupabaseAdmin();
  const { data: pending } = await admin
    .from("pending_manager_assignments")
    .select("email, listing_id")
    .eq("email", cleaned)
    .maybeSingle();
  if (!pending?.listing_id) return;

  await applyManagerAssignment({
    listingId: String(pending.listing_id),
    email: cleaned,
  });
}
