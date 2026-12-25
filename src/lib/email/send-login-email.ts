import { parseSiteLocale, type DemoLanguage } from "@/lib/demo/language";
import {
  getVibeUpFromEmail,
  sendTransactionalEmail,
} from "@/lib/email/mailer";

export interface LoginEmailInput {
  to: string;
  name: string;
  loginUrl: string;
  code: string;
  locale?: DemoLanguage;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function loginEmailSubject(code: string, locale: DemoLanguage = "it") {
  return locale === "en"
    ? `Your VibeUp code: ${code}`
    : `Il tuo codice VibeUp: ${code}`;
}

function copyFor(locale: DemoLanguage) {
  if (locale === "en") {
    return {
      title: "Your VibeUp sign-in code",
      hello: "Hi",
      body: "Use this code on the VibeUp sign-in screen, or tap the button and then Entra. The code and the link last 15 minutes and work only once. A new email cancels the previous one. If you didn't ask for this, ignore this email.",
      codeLabel: "Your code",
      button: "Open VibeUp",
      fallback: "If the button does not work, copy and paste this link into the browser:",
      signoff: "See you soon,",
      team: "The VibeUp team",
    };
  }
  return {
    title: "Il tuo codice per entrare in VibeUp",
    hello: "Ciao",
    body: "Usa questo codice nella schermata di accesso, oppure tocca il pulsante e poi Entra. Codice e link valgono 15 minuti e si usano una volta sola. Un nuovo invio annulla i precedenti. Se non l'hai chiesto tu, ignora questa mail.",
    codeLabel: "Il tuo codice",
    button: "Apri VibeUp",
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
                <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:rgba(15,15,17,0.72);">
                  ${escapeHtml(copy.body)}
                </p>
                <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(15,15,17,0.45);">${escapeHtml(copy.codeLabel)}</p>
                <p style="margin:0 0 24px;font-size:32px;letter-spacing:0.28em;font-weight:800;">${escapeHtml(input.code)}</p>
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

${copy.codeLabel}: ${input.code}

${input.loginUrl}

${copy.signoff}
${copy.team}
${fromEmail}`;
}

export async function sendLoginEmail(input: LoginEmailInput) {
  const locale = parseSiteLocale(input.locale);
  return sendTransactionalEmail({
    to: input.to,
    subject: loginEmailSubject(input.code, locale),
    text: buildLoginEmailText(input, locale),
    html: buildLoginEmailHtml(input, locale),
    marketingFooter: false,
  });
}
