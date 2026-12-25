import Link from "next/link";

export function UnauthorizedAccess({
  anonymous,
  description = "Questa pagina è riservata agli amministratori.",
}: {
  anonymous: boolean;
  description?: string;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background px-4 py-12">
      <div className="flex w-full max-w-md flex-col justify-center">
        <h1 className="text-2xl font-black text-primary-black">
          Accesso non autorizzato
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-primary-black/60">
          {description}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {anonymous ? (
            <Link
              href="/entra"
              className="inline-flex min-h-11 items-center justify-center rounded-2xl bg-paper px-5 text-sm font-semibold text-ink-inverse"
            >
              Accedi
            </Link>
          ) : null}
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-2xl border border-primary-black/10 px-5 text-sm font-semibold text-primary-black"
          >
            Torna alla home
          </Link>
        </div>
      </div>
    </div>
  );
}
