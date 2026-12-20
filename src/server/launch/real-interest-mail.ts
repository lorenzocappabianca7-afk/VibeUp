import { adminNotifyEmails } from "@/lib/admin-access";
import { isTransactionalEmailConfigured, sendTransactionalEmail } from "@/lib/email/mailer";
import { getSiteUrl } from "@/lib/site";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function line(label: string, value: string) {
  return `${label}: ${value || "—"}`;
}

export async function sendRealInterestAdminEmail(input: {
  requestId: string;
  name: string;
  phone: string;
  email: string;
  location: string;
  partyDate: string;
  guestCount: number;
  services: string;
  djOutcome: string;
  photographerOutcome: string;
}) {
  const recipients = adminNotifyEmails();
  if (recipients.length === 0 || !isTransactionalEmailConfigured()) {
    return { ok: false as const };
  }
  const name = input.name.trim() || "iscritto";
  const adminUrl = `${getSiteUrl()}/admin/demo?tab=richieste#${encodeURIComponent(input.requestId)}`;
  const rows = [
    line("Nome", name),
    line("Telefono", input.phone),
    line("Email", input.email),
    line("Location", input.location),
    line("Data", input.partyDate),
    line("Invitati", String(input.guestCount)),
    line("Servizi", input.services),
    line("DJ", input.djOutcome),
    line("Fotografo", input.photographerOutcome),
    line("Admin", adminUrl),
  ];
  const subject = `Nuova richiesta reale – ${name}`;
  const text = rows.join("\n");
  const html = `<!DOCTYPE html>
<html lang="it">
  <body style="margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1A1C21;">
    ${rows.map((row) => `<p style="margin:0 0 8px;font-size:15px;">${escapeHtml(row)}</p>`).join("")}
  </body>
</html>`;
  const results = await Promise.all(
    recipients.map((to) =>
      sendTransactionalEmail({
        to,
        subject,
        html,
        text,
        fromName: "VibeUp",
        marketingFooter: false,
      }),
    ),
  );
  return { ok: results.every((result) => result.ok) };
}
