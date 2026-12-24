import {
  cleanDreamVenue,
  isVibeUpCode,
  joinPhone,
  normalizeCode,
  normalizeEmail,
} from "@/lib/launch/fields";
import { parseSiteLocale } from "@/lib/demo/language";
import { hashClientIp, sendVerificationEmail } from "@/server/launch/code-mail";
import { domainHasMx } from "@/server/launch/mx";
import { attachVerifyCookie } from "@/server/launch/signup-cookie";
import { demoAccessPath, ensureDemoAccessToken } from "@/server/launch/demo-access";
import { isTesterEmail } from "@/server/launch/testers";
import {
  asText,
  clientIp,
  clientUserAgent,
  guardLaunchRequest,
  isUuid,
  launchError,
  launchOk,
  readJsonObject,
  requestOrigin,
} from "@/server/launch/request";
import { rateLimit } from "@/server/http/rate-limit";
import { rejectLargeRequest } from "@/server/http/request-limits";
import { deliverWelcomeEmail } from "@/server/launch/welcome-mail";
import {
  finishConfirmedSignup,
  issueEmailCode,
  recordConsents,
  recordVerifyMail,
  savePendingSignup,
  saveSignupDetails,
  startEmailSignup,
} from "@/server/repositories/waitlist";
import { type NextRequest } from "next/server";

export const runtime = "nodejs";

async function deliverCode(input: {
  signupId: string;
  email: string;
  firstName: string;
  code: string;
  confirmToken: string;
  sentAt: string;
  origin: string;
  locale: ReturnType<typeof parseSiteLocale>;
}) {
  const mailed = await sendVerificationEmail({
    to: input.email,
    firstName: input.firstName,
    code: input.code,
    confirmToken: input.confirmToken,
    signupId: input.signupId,
    origin: input.origin,
    locale: input.locale,
  });
  if (!mailed.ok) {
    await recordVerifyMail(input.signupId, "error", null);
    return launchError(503, "send_failed");
  }
  await recordVerifyMail(input.signupId, "sent", mailed.id);
  const response = launchOk({ signupId: input.signupId, sentAt: input.sentAt });
  attachVerifyCookie(response, input.signupId);
  return response;
}

async function emailCanReceive(email: string) {
  const domain = email.split("@")[1] ?? "";
  return domainHasMx(domain);
}

export async function POST(request: NextRequest) {
  const tooBig = rejectLargeRequest(request, 16_000);
  if (tooBig) return tooBig;

  const body = await readJsonObject(request);
  if (!body) return launchError(400, "invalid");

  const email = normalizeEmail(asText(body.email));
  const tester = isTesterEmail(email);
  const limited = await rateLimit(request, {
    scope: "launch-signup",
    limit: tester ? 80 : 8,
    windowMs: 60 * 60 * 1000,
  });
  if (limited) return limited;

  const signupId = asText(body.signupId).trim();
  if (body.preferences === true && isUuid(signupId)) {
    const saved = await saveSignupDetails(signupId, {
      highSchool: asText(body.highSchool),
      dreamVenue: asText(body.dreamVenue),
    }).catch(() => null);
    if (!saved) return launchError(500, "unavailable");
    if (!saved.ok) return launchError(saved.error === "not_found" ? 404 : 400, saved.error);
    return launchOk({ ok: true });
  }

  const hasConsents = body.consentPrivacy === true && body.consentRules === true;
  const completing = hasConsents && isUuid(signupId);

  if (!completing && !tester) {
    const emailLimited = await guardLaunchRequest(
      request,
      "launch-signup-email",
      4,
      60 * 60 * 1000,
      email || "missing",
    );
    if (emailLimited) return emailLimited;
  }

  const referralRaw = normalizeCode(asText(body.referralCode));
  const marketing = body.consentMarketing === true;
  const ipHash = hashClientIp(clientIp(request));
  const undecided = body.dreamVenueUndecided === true;
  const typedVenue = cleanDreamVenue(asText(body.dreamVenue));
  const draft = {
    firstName: asText(body.firstName),
    lastName: asText(body.lastName),
    email,
    phone: joinPhone(asText(body.phonePrefix) || "+39", asText(body.phoneNational)),
    birthDate: asText(body.birthDate),
    highSchool: asText(body.highSchool),
    dreamVenue: undecided ? null : typedVenue || null,
    dreamVenueUndecided: undecided,
    referralCode: isVibeUpCode(referralRaw) ? referralRaw : null,
    consentMarketing: marketing,
    ipHash,
    locale: parseSiteLocale(body.locale),
  };

  if (!hasConsents) {
    if ((await emailCanReceive(email)) === false) return launchError(400, "no_mx");
    const started = await startEmailSignup({
      firstName: draft.firstName,
      lastName: draft.lastName,
      email,
      phone: joinPhone(asText(body.phonePrefix) || "+39", asText(body.phoneNational)),
      ipHash,
      locale: draft.locale,
    }).catch(() => null);
    if (!started) return launchError(500, "unavailable");
    if (!started.ok) return launchError(started.error === "invalid" ? 400 : 409, started.error);

    const issued = await issueEmailCode(started.id).catch(() => null);
    if (!issued) return launchError(500, "unavailable");
    if (!issued.ok) {
      if (issued.error === "wait") {
        return launchOk({ signupId: started.id, sentAt: new Date().toISOString() });
      }
      return launchError(409, issued.error);
    }

    const mailed = await deliverCode({
      signupId: started.id,
      email: issued.email,
      firstName: issued.firstName,
      code: issued.code,
      confirmToken: issued.confirmToken,
      sentAt: issued.sentAt,
      origin: requestOrigin(request),
      locale: draft.locale,
    });
    return mailed;
  }

  if (completing) {
    const finished = await finishConfirmedSignup(signupId, draft, {
      ipHash,
      userAgent: clientUserAgent(request),
    }).catch(() => null);
    if (!finished) return launchError(500, "unavailable");
    if (!finished.ok) {
      const status = finished.error === "invalid" || finished.error === "not_found" ? 400 : 409;
      return launchError(status, finished.error);
    }
    if (finished.welcomePending) {
      await deliverWelcomeEmail({
        signupId: finished.id,
        email: finished.email,
        firstName: finished.firstName,
        code: finished.vibeupCode,
      }).catch((error: unknown) => {
        console.error("[welcome] invio non riuscito", error instanceof Error ? error.message : error);
      });
    }
    const token = await ensureDemoAccessToken(finished.id).catch(() => null);
    return launchOk({
      signupId: finished.id,
      vibeupCode: finished.vibeupCode,
      ...(token ? { demoPath: demoAccessPath(token) } : {}),
    });
  }

  if ((await emailCanReceive(draft.email)) === false) return launchError(400, "no_mx");
  const saved = await savePendingSignup(draft).catch(() => null);
  if (!saved) return launchError(500, "unavailable");
  if (!saved.ok) return launchError(saved.error === "invalid" ? 400 : 409, saved.error);

  const logged = await recordConsents({
    signupId: saved.id,
    marketing,
    ipHash,
    userAgent: clientUserAgent(request),
  }).catch(() => null);
  if (!logged?.ok) return launchError(500, "unavailable");

  const issued = await issueEmailCode(saved.id).catch(() => null);
  if (!issued) return launchError(500, "unavailable");
  if (!issued.ok) {
    if (issued.error === "wait") {
      return launchOk({ signupId: saved.id, sentAt: new Date().toISOString() });
    }
    return launchError(409, issued.error);
  }

  const mailed = await deliverCode({
    signupId: saved.id,
    email: issued.email,
    firstName: issued.firstName,
    code: issued.code,
    confirmToken: issued.confirmToken,
    sentAt: issued.sentAt,
    origin: requestOrigin(request),
    locale: draft.locale,
  });
  return mailed;
}
