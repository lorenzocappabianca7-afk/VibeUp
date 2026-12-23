import { parseSiteLocale, type DemoLanguage } from "@/lib/demo/language";
import {
  getVibeUpFromEmail,
  sendTransactionalEmail,
} from "@/lib/email/mailer";

export interface LoginEmailInput {
  to: string;
  name: string;
  loginUrl: string;
  locale?: DemoLanguage;
  sentAt?: Date;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function loginEmailClock(sentAt = new Date()) {
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(sentAt);
}

export function loginEmailSubject(locale: DemoLanguage, sentAt = new Date()) {
  const clock = loginEmailClock(sentAt);
  return locale === "en"
    ? `Your link to sign in to VibeUp · ${clock}`
    : `Il tuo link per entrare in VibeUp · ${clock}`;
}

function copyFor(locale: DemoLanguage) {
  if (locale === "en") {
    return {
      title: "Your link to sign in to VibeUp",
      hello: "Hi",
      body: "Tap the button to sign in. The link lasts 30 minutes and can be used only once. If you didn't ask for it, ignore this email.",
      button: "Sign in to VibeUp",
      fallback: "If the button does not work, copy and paste this link into the browser:",
      signoff: "See you soon,",
      team: "The VibeUp team",
    };
  }
  return {
    title: "Il tuo link per entrare in VibeUp",
    hello: "Ciao",
    body: "Tocca il pulsante per entrare. Il link vale 30 minuti e si può usare una volta sola. Se non l'hai chiesto tu, ignora questa mail.",
    button: "Entra in VibeUp",
    fallback: "Se il pulsante non funziona, copia e incolla questo link nel browser:",
    signoff: "A presto,",
    team: "Il team VibeUp",
  };
}

function buildLoginEmailHtml(input: LoginEmailInput, locale: DemoLanguage) {
  const copy = copyFor(locale);
  const displayName = input.name.trim() || (locale === "en" ? "there" : "ciao");
  const fromEmail = getVibeUpFromEmail();
  return `<!DOCTYPE html>
<html lang="${locale}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(copy.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f6f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F0F11;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f6f7;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid rgba(15,15,17,0.08);">
            <tr>
              <td style="padding:28px 28px 12px;background:#0F0F11;color:#ffffff;">
                <p style="margin:0;font-size:13px;letter-spacing:0.16em;text-transform:uppercase;opacity:0.7;">VibeUp</p>
                <h1 style="margin:10px 0 0;font-size:24px;line-height:1.25;">${escapeHtml(copy.title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <p style="margin:0 0 14px;font-size:16px;line-height:1.5;">${escapeHtml(copy.hello)} ${escapeHtml(displayName)},</p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:rgba(15,15,17,0.72);">
                  ${escapeHtml(copy.body)}
                </p>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
                  <tr>
                    <td style="border-radius:999px;background:#32B4B4;">
                      <a href="${escapeHtml(input.loginUrl)}" style="display:inline-block;padding:14px 22px;font-size:15px;font-weight:700;color:#0F0F11;text-decoration:none;">
                        ${escapeHtml(copy.button)}
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:rgba(15,15,17,0.45);">
                  ${escapeHtml(copy.fallback)}
                </p>
                <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;color:#1F8F8F;">
                  ${escapeHtml(input.loginUrl)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 28px;border-top:1px solid rgba(15,15,17,0.08);">
                <p style="margin:0;font-size:12px;line-height:1.5;color:rgba(15,15,17,0.45);">
                  ${escapeHtml(copy.signoff)}<br />
                  ${escapeHtml(copy.team)}<br />
                  <a href="mailto:${fromEmail}" style="color:#1F8F8F;text-decoration:none;">${fromEmail}</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function buildLoginEmailText(input: LoginEmailInput, locale: DemoLanguage) {
  const copy = copyFor(locale);
  const displayName = input.name.trim() || (locale === "en" ? "there" : "ciao");
  const fromEmail = getVibeUpFromEmail();
  return `${copy.hello} ${displayName},

${copy.body}

${input.loginUrl}

${copy.signoff}
${copy.team}
${fromEmail}`;
}

export async function sendLoginEmail(input: LoginEmailInput) {
  const locale = parseSiteLocale(input.locale);
  const sentAt = input.sentAt ?? new Date();
  return sendTransactionalEmail({
    to: input.to,
    subject: loginEmailSubject(locale, sentAt),
    text: buildLoginEmailText(input, locale),
    html: buildLoginEmailHtml(input, locale),
    marketingFooter: false,
  });
}
