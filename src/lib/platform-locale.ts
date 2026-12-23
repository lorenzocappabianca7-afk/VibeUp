import { isPlatformLive } from "@/lib/platform";

/** Real platform routes stay Italian. Demo and the pre-launch landing keep IT/EN. */
export function isPlatformItalianOnlyPath(pathname: string | null | undefined) {
  if (!isPlatformLive()) return false;
  const path = pathname ?? "";
  return path !== "/demo" && !path.startsWith("/demo/");
}
