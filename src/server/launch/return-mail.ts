import { parseSiteLocale, type DemoLanguage } from "@/lib/demo/language";
import { isTransactionalEmailConfigured, sendTransactionalEmail } from "@/lib/email/mailer";
import { isLocalTestInbox } from "@/server/launch/code-mail";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const PREVIEW_PATH = path.join(process.cwd(), ".tmp", "emails", "return-preview.html");

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function codeAccessUrl(token: string, origin: string) {
  return `${origin.replace(/\/$/, "")}/?t=${encodeURIComponent(token)}#il-mio-codice`;
}

export function buildReturnEmail(input: {
  firstName: string;
  codeUrl: string;
  demoUrl: string;
  locale?: DemoLanguage;
}) {
  const locale = parseSiteLocale(input.locale);
  const name = input.firstName.trim() || (locale === "en" ? "there" : "ciao");
  const copy =
    locale === "en"
      ? {
          subject: "Your VibeUp link",
          greeting: `Hi ${name},`,
          lead: "Here is the link to open your VibeUpcode and the demo again.",
          code: "Open my VibeUpcode",
          demo: "Open the demo",
          ignore: "If you did not ask for this, you can ignore this email.",
        }
      : {
          subject: "Il tuo link VibeUp",
          greeting: `Ciao ${name},`,
          lead: "Ecco il link per tornare al tuo VibeUpcode e alla demo.",
          code: "Apri il mio VibeUpcode",
          demo: "Apri la demo",
          ignore: "Se non hai chiesto questo link, puoi ignorare questa email.",
        };
  const text = [
    copy.greeting,
    "",
    copy.lead,
    "",
    `${copy.code}: ${input.codeUrl}`,
    `${copy.demo}: ${input.demoUrl}`,
    "",
    copy.ignore,
  ].join("\n");
  const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const html = `<!DOCTYPE html>
<html lang="${locale}">
  <body style="margin:0;padding:24px;background:#F4F4F6;font-family:${font};color:#1A1C21;">
    <p style="margin:0 0 12px;font-size:16px;">${escapeHtml(copy.greeting)}</p>
    <p style="margin:0 0 18px;font-size:16px;line-height:1.5;">${escapeHtml(copy.lead)}</p>
    <p style="margin:0 0 12px;"><a href="${escapeHtml(input.codeUrl)}" style="color:#1A9E9E;font-weight:700;">${escapeHtml(copy.code)}</a></p>
    <p style="margin:0 0 18px;"><a href="${escapeHtml(input.demoUrl)}" style="color:#1A9E9E;font-weight:700;">${escapeHtml(copy.demo)}</a></p>
    <p style="margin:0;font-size:14px;color:#6B6E76;">${escapeHtml(copy.ignore)}</p>
  </body>
</html>`;
  return { subject: copy.subject, text, html };
}

export async function sendReturnEmail(input: {
  to: string;
  firstName: string;
  codeUrl: string;
  demoUrl: string;
  locale?: DemoLanguage;
}) {
  const mail = buildReturnEmail(input);
  if (!isTransactionalEmailConfigured() || isLocalTestInbox(input.to)) {
    await mkdir(path.dirname(PREVIEW_PATH), { recursive: true });
    await writeFile(PREVIEW_PATH, mail.html, "utf8");
    return { ok: true as const };
  }
  return sendTransactionalEmail({
    to: input.to,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    fromName: "VibeUp",
    marketingFooter: false,
  });
}
