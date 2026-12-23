export default function ManagerResponseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto box-border min-h-dvh max-w-lg bg-platform-bg px-4 py-8 text-platform-text">
      {children}
    </div>
  );
}
