import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export const EMAIL_LOGIN_TTL_MS = 15 * 60 * 1000;
export const EMAIL_CODE_MAX_ATTEMPTS = 5;

export function createEmailLoginToken() {
  return randomBytes(32).toString("hex");
}

export function createEmailLoginCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashEmailLoginToken(token: string) {
  return createHash("sha256").update(token.trim().toLowerCase()).digest("hex");
}

export function hashEmailLoginCode(email: string, code: string) {
  return createHash("sha256")
    .update(`${email.trim().toLowerCase()}:${code.trim()}`)
    .digest("hex");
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

export function isEmailLoginCode(value: string) {
  return /^\d{6}$/.test(value.trim());
}
