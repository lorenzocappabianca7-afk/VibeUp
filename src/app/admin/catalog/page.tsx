import { ProtectedCatalogManager } from "@/components/admin/protected-catalog-manager";
import { getServerAdminAccess } from "@/lib/auth/staff-access";
import { pageMetadata, STATIC_PAGE_METADATA } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = pageMetadata({
  ...STATIC_PAGE_METADATA.adminCatalog,
});

export default async function AdminCatalogPage() {
  const access = await getServerAdminAccess();
  if (access !== "allowed") {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
        <h1 className="text-2xl font-black text-primary-black">
          Accesso non autorizzato
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-primary-black/60">
          Questa pagina è riservata agli amministratori.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-2xl bg-paper px-5 text-sm font-semibold text-ink-inverse"
        >
          Torna alla home
        </Link>
      </div>
    );
  }

  return <ProtectedCatalogManager />;
}
