import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest } from "@/server/http/request-limits";
import { hashClientIp } from "@/server/launch/code-mail";
import {
  asText,
  clientIp,
  clientUserAgent,
  isUuid,
  launchError,
  launchOk,
  readJsonObject,
} from "@/server/launch/request";
import { sendRealInterestAdminEmail } from "@/server/launch/real-interest-mail";
import {
  maskedSignupContact,
  readSignupContact,
  saveRealInterest,
  type RealInterestChannel,
} from "@/server/repositories/real-interest";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { type NextRequest } from "next/server";

export const runtime = "nodejs";

const HOUR = 60 * 60 * 1000;

function asChannel(value: unknown): RealInterestChannel | null {
  return value === "whatsapp" || value === "email" ? value : null;
}

function clip(value: unknown, max: number) {
  return asText(value).trim().slice(0, max);
}

export async function POST(request: NextRequest) {
  const tooBig = rejectLargeRequest(request, 16_000);
  if (tooBig) return tooBig;

  const body = await readJsonObject(request);
  if (!body) return launchError(400, "invalid");
  const signupId = clip(body.signupId, 80);
  if (!isUuid(signupId)) return launchError(400, "invalid");

  const limited = await rateLimit(request, {
    scope: "demo-real-interest",
    limit: 8,
    windowMs: HOUR,
    bucket: signupId,
  });
  if (limited) return limited;

  if (body.preview === true) {
    const signup = await readSignupContact(signupId);
    if (!signup) return launchError(404, "not_found");
    return launchOk(maskedSignupContact(signup));
  }

  const partyDate = clip(body.partyDate, 10);
  const locationId = clip(body.locationId, 80);
  const locationName = clip(body.locationName, 120);
  const guestCount = Number(body.guestCount);
  const partyServices = Array.isArray(body.partyServices)
    ? body.partyServices.filter((item): item is string => typeof item === "string").slice(0, 8)
    : [];
  const savedVendors = await readSavedVendorOutcomes(signupId);
  const djOutcome = savedVendors.dj || clip(body.djOutcome, 120);
  const photographerOutcome = savedVendors.photographer || clip(body.photographerOutcome, 120);
  const signup = await readSignupContact(signupId);
  const channel =
    asChannel(body.channel) ?? (signup?.phone?.trim() ? "whatsapp" : "email");
  if (!partyDate || !locationName) return launchError(400, "invalid");

  const ip = clientIp(request);
  const result = await saveRealInterest({
    signupId,
    locationId,
    locationName,
    partyDate,
    guestCount: Number.isFinite(guestCount) ? Math.round(guestCount) : 0,
    channel,
    consent: body.consent === true,
    partyServices,
    djOutcome,
    photographerOutcome,
    ipHash: ip ? hashClientIp(ip) : null,
    userAgent: clientUserAgent(request),
  });
  if (!result.ok) {
    if (result.error === "already") return launchOk({ already: true });
    const status = result.error === "not_found" ? 404 : 400;
    return launchError(status, result.error);
  }
  if (signup) {
    try {
      await sendRealInterestAdminEmail({
        requestId: result.id,
        name: `${signup.first_name} ${signup.last_name}`.trim(),
        phone: signup.phone?.trim() || "",
        email: signup.email,
        location: locationName,
        partyDate,
        guestCount: Number.isFinite(guestCount) ? Math.round(guestCount) : 0,
        services: partyServices.join(", "),
        djOutcome,
        photographerOutcome,
      });
    } catch (error) {
      console.error("[real-interest]", error instanceof Error ? error.message : "mail admin non inviata");
    }
  }
  return launchOk({ id: result.id });
}

async function readSavedVendorOutcomes(signupId: string) {
  if (!isSupabaseConfigured()) return { dj: "", photographer: "" };
  const { data, error } = await getSupabaseAdmin()
    .from("demo_submissions")
    .select("payload")
    .filter("payload->>signup_id", "eq", signupId)
    .limit(20);
  if (error || !data) return { dj: "", photographer: "" };
  let dj = "";
  let photographer = "";
  for (const row of data as { payload?: { djOutcome?: unknown; photographerOutcome?: unknown } }[]) {
    const nextDj = typeof row.payload?.djOutcome === "string" ? row.payload.djOutcome.trim() : "";
    const nextPhoto =
      typeof row.payload?.photographerOutcome === "string" ? row.payload.photographerOutcome.trim() : "";
    if (nextDj) dj = nextDj;
    if (nextPhoto) photographer = nextPhoto;
  }
  return { dj, photographer };
}
