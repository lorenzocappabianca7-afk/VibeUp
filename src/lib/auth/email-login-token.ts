import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const EMAIL_LOGIN_TTL_MS = 30 * 60 * 1000;

export function createEmailLoginToken() {
  return randomBytes(32).toString("hex");
}

export function hashEmailLoginToken(token: string) {
  return createHash("sha256").update(token.trim().toLowerCase()).digest("hex");
}

export function emailLoginHashesMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function emailLoginExpiryIso(now = Date.now()) {
  return new Date(now + EMAIL_LOGIN_TTL_MS).toISOString();
}
