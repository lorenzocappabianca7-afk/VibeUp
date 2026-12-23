import { redirect } from "next/navigation";

interface PageProps {
  params: Promise<{ token: string; action: string }>;
}

export default async function ManagerEmailActionPage({ params }: PageProps) {
  const { token: rawToken } = await params;
  const token = typeof rawToken === "string" ? rawToken.trim() : "";
  redirect(token ? `/r/${encodeURIComponent(token)}` : "/");
}
