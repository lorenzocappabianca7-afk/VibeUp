/** SHA-256 hex of a local activation token. The raw token stays only in the email. */
export async function hashActivationToken(token: string) {
  const data = new TextEncoder().encode(token.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function isHashedActivationToken(value: string | undefined) {
  return Boolean(value && /^[a-f0-9]{64}$/.test(value));
}
