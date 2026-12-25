import { ProtectedCatalogManager } from "@/components/admin/protected-catalog-manager";
import { UnauthorizedAccess } from "@/components/auth/unauthorized-access";
import { getServerAdminAccess } from "@/lib/auth/staff-access";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.adminCatalog,
});

export default async function AdminCatalogPage() {
  const access = await getServerAdminAccess();
  if (access !== "allowed") {
    return <UnauthorizedAccess anonymous={access === "anonymous"} />;
  }

  return <ProtectedCatalogManager />;
}
