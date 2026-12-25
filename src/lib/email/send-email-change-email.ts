import {
  getVibeUpFromEmail,
  sendTransactionalEmail,
} from "@/lib/email/mailer";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrap(title: string, bodyHtml: string, bodyText: string) {
  const fromEmail = getVibeUpFromEmail();
  const html = `<!DOCTYPE html>
<html lang="it">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f6f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F0F11;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f6f7;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid rgba(15,15,17,0.08);">
            <tr>
              <td style="padding:28px 28px 12px;background:#0F0F11;color:#ffffff;">
                <p style="margin:0;font-size:13px;letter-spacing:0.16em;text-transform:uppercase;opacity:0.7;">VibeUp</p>
                <h1 style="margin:10px 0 0;font-size:24px;line-height:1.25;">${escapeHtml(title)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 28px 28px;border-top:1px solid rgba(15,15,17,0.08);">
                <p style="margin:0;font-size:12px;line-height:1.5;color:rgba(15,15,17,0.45);">
                  A presto,<br />
                  Il team VibeUp<br />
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
  const text = `${bodyText}

A presto,
Il team VibeUp
${fromEmail}`;
  return { html, text };
}

export async function sendEmailChangeCodeEmail(input: {
  to: string;
  code: string;
}) {
  const title = "Conferma la nuova email VibeUp";
  const body = `Usa questo codice per confermare il cambio email. Vale 15 minuti e si usa una volta sola. L'indirizzo cambia solo dopo il codice.`;
  const packed = wrap(
    title,
    `<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:rgba(15,15,17,0.72);">${escapeHtml(body)}</p>
     <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:rgba(15,15,17,0.45);">Il tuo codice</p>
     <p style="margin:0;font-size:32px;letter-spacing:0.28em;font-weight:800;">${escapeHtml(input.code)}</p>`,
    `${body}\n\nIl tuo codice: ${input.code}`,
  );
  return sendTransactionalEmail({
    to: input.to,
    subject: `Il tuo codice VibeUp: ${input.code}`,
    text: packed.text,
    html: packed.html,
    marketingFooter: false,
  });
}

export async function sendEmailChangeNoticeEmail(input: {
  to: string;
  newEmail: string;
}) {
  const title = "Richiesta di cambio email";
  const body = `Qualcuno ha chiesto di cambiare l'email del tuo account VibeUp in ${input.newEmail}. Se sei stato tu, conferma il codice arrivato al nuovo indirizzo. Se non sei stato tu, ignora questa mail: l'email attuale resta valida.`;
  const packed = wrap(
    title,
    `<p style="margin:0;font-size:15px;line-height:1.6;color:rgba(15,15,17,0.72);">${escapeHtml(body)}</p>`,
    body,
  );
  return sendTransactionalEmail({
    to: input.to,
    subject: "Richiesta di cambio email su VibeUp",
    text: packed.text,
    html: packed.html,
    marketingFooter: false,
  });
}
