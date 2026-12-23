/** Same-origin relative path only. External or protocol-relative targets become `/`. */
export function safeNextPath(next: string | null | undefined): string {
  const raw = (next ?? "").trim();
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "/";
  }
  if (raw.includes("://")) return "/";
  try {
    const decoded = decodeURIComponent(raw);
    if (
      decoded.startsWith("//") ||
      decoded.includes("\\") ||
      decoded.includes("://")
    ) {
      return "/";
    }
    const url = new URL(raw, "https://vibeup.local");
    if (url.origin !== "https://vibeup.local") return "/";
    if (!url.pathname.startsWith("/") || url.pathname.startsWith("//")) {
      return "/";
    }
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}
