import { isEmailAddress, normalizeEmail } from "@/lib/launch/fields";
import { parseSiteLocale } from "@/lib/demo/language";
import { sendVerificationEmail } from "@/server/launch/code-mail";
import { demoAccessUrl, ensureDemoAccessToken } from "@/server/launch/demo-access";
import {
  asText,
  launchError,
  launchOk,
  readJsonObject,
  requestOrigin,
} from "@/server/launch/request";
import { codeAccessUrl, sendReturnEmail } from "@/server/launch/return-mail";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest } from "@/server/http/request-limits";
import { issueEmailCode } from "@/server/repositories/waitlist";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { type NextRequest } from "next/server";

export const runtime = "nodejs";

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const tooBig = rejectLargeRequest(request, 8_000);
  if (tooBig) return tooBig;
  const body = await readJsonObject(request);
  const email = normalizeEmail(asText(body?.email));
  if (!isEmailAddress(email)) return launchOk({ ok: true });

  const ipLimited = await rateLimit(request, {
    scope: "launch-return-ip",
    limit: 3,
    windowMs: WINDOW_MS,
  });
  const emailLimited = await rateLimit(request, {
    scope: "launch-return-email",
    limit: 3,
    windowMs: WINDOW_MS,
    bucket: email,
  });
  if (ipLimited || emailLimited) return launchOk({ ok: true });

  try {
    await deliverReturnLink(email, requestOrigin(request));
  } catch (error) {
    console.error("[return-link]", error instanceof Error ? error.message : "invio non riuscito");
    return launchError(503, "send_failed");
  }
  return launchOk({ ok: true });
}

async function deliverReturnLink(email: string, origin: string) {
  if (!isSupabaseConfigured()) return;
  const { data, error } = await getSupabaseAdmin()
    .from("waitlist_signups")
    .select("id, email, first_name, email_verified_at, vibeup_code, locale")
    .eq("email", email)
    .order("email_verified_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as {
    id: string;
    email: string;
    first_name: string;
    email_verified_at: string | null;
    vibeup_code: string | null;
    locale?: string | null;
  } | null;
  if (!row) return;

  const locale = parseSiteLocale(row.locale);
  if (!row.email_verified_at) {
    const issued = await issueEmailCode(row.id, { enforceWait: false });
    if (!issued.ok) return;
    const mailed = await sendVerificationEmail({
      to: issued.email,
      firstName: issued.firstName,
      code: issued.code,
      confirmToken: issued.confirmToken,
      signupId: row.id,
      origin,
      locale,
    });
    if (!mailed.ok) throw new Error("send_failed");
    return;
  }

  const token = await ensureDemoAccessToken(row.id);
  if (!token) return;
  const mailed = await sendReturnEmail({
    to: row.email,
    firstName: row.first_name,
    locale,
    codeUrl: codeAccessUrl(token, origin),
    demoUrl: demoAccessUrl(token, origin),
  });
  if (!mailed.ok) throw new Error("send_failed");
}
