import { isPlatformLive } from "@/lib/platform";
import Link from "next/link";

export function MissingPage({
  title,
  body,
  href = "/",
  cta,
  legacyCta,
}: {
  title: string;
  body: string;
  href?: string;
  cta: string;
  legacyCta?: string;
}) {
  if (!isPlatformLive()) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-background px-6 text-center">
        <h1 className="text-xl font-bold text-primary-black">{title}</h1>
        <p className="mt-2 text-sm text-primary-black/60">{body}</p>
        <Link
          href={href}
          className="mt-6 rounded-2xl bg-brand-teal px-6 py-3 text-sm font-medium text-ink-inverse"
        >
          {legacyCta ?? cta}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center bg-platform-bg px-6 text-center">
      <h1 className="font-[family-name:var(--font-brand)] text-[26px] font-extrabold tracking-tight text-platform-text">
        {title}
      </h1>
      <p className="mt-2 text-[14px] text-platform-text-secondary">{body}</p>
      <Link
        href={href}
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-platform-pink px-5 font-[family-name:var(--font-brand)] text-[15px] font-extrabold text-platform-bg"
      >
        {cta}
      </Link>
    </div>
  );
}
