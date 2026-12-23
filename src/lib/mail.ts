import { createTransport } from "nodemailer";
import { openText, sealText } from "./chat-seal";
import { rpc } from "./server";

// Email from the site itself, sent by the owner's own Gmail with an "app password": the one saved in HQ > Chat
// (sealed, migration 049), else GMAIL_APP_PASSWORD. Off without either. Every failure is kept for HQ > Chat (orbit_chat_mail_error), so a revoked password never goes unseen.
export const MAIL_USER = process.env.GMAIL_USER || "transferorbi@gmail.com";
const tidy = (s: string) => s.replace(/\s/g, ""); // Google shows it in groups of four
const pass = async () => openText(await rpc<string | null>("orbit_chat_pass", {})) || tidy(process.env.GMAIL_APP_PASSWORD || "");
export const mailOn = async () => !!(await pass());

const gmail = (pw: string) => createTransport({
  host: "smtp.gmail.com", port: 465, secure: true, auth: { user: MAIL_USER, pass: pw },
  connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
});
const refused = (e: unknown) => (e as { code?: string })?.code === "EAUTH";

/** HQ > Chat: tries the password with Gmail and keeps it only if Gmail takes it ("" forgets it). Returns what is wrong, or "". */
export async function savePass(raw: string): Promise<string> {
  const pw = tidy(raw);
  if (pw) {
    if (!/^[a-z]{16}$/i.test(pw)) return "An app password is 16 letters. This is not your normal Gmail password.";
    try {
      await gmail(pw).verify();
    } catch (e) {
      console.error("gmail check", (e as { code?: string })?.code);
      return refused(e) ? `Gmail didn't accept it. Make a new app password while logged in as ${MAIL_USER}, then paste it here.` : "Gmail didn't answer. Try again in a minute.";
    }
  }
  await rpc("orbit_chat_pass", { p_pass: pw && sealText(pw) });
  return "";
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export interface Mail { title: string; lines: string[]; button: [string, string]; foot: string }

export function mailHtml(m: Mail) {
  const p = m.lines.map((l) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#c9c9c9;white-space:pre-wrap;word-break:break-word">${esc(l)}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#000"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0c0c0c;border:1px solid #262626;border-radius:16px;font-family:Helvetica,Arial,sans-serif"><tr><td style="padding:32px 28px"><p style="margin:0 0 22px;font-size:13px;font-weight:700;color:#8a8a8a">Orbi Transfer</p><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#fff">${esc(m.title)}</h1>${p}<p style="margin:24px 0"><a href="${esc(m.button[1])}" style="display:inline-block;background:#fff;color:#000;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:999px">${esc(m.button[0])}</a></p><p style="margin:0;font-size:12px;line-height:1.5;color:#7a7a7a">${esc(m.foot)}</p></td></tr></table></td></tr></table></body></html>`;
}

/** true once the mail service took it; never throws (a chat message must not fail because of its email) */
export async function sendMail(to: string[], subject: string, m: Mail): Promise<boolean> {
  try {
    const pw = await pass();
    if (!pw) return false;
    if (!(await rpc<boolean>("orbit_chat_mail", {}))) throw new Error("200 chat emails sent today: the rest wait, so Gmail does not block the account");
    await gmail(pw).sendMail({
      from: { name: "Orbi Transfer", address: MAIL_USER }, to: to.map((address) => ({ name: "", address })), subject,
      html: mailHtml(m), text: `${m.title}\n\n${m.lines.join("\n\n")}\n\n${m.button[0]}: ${m.button[1]}\n\n${m.foot}`,
    });
    return true;
  } catch (e) {
    console.error("mail", e);
    await rpc("orbit_chat_mail_error", { p_error: refused(e) ? "Gmail refused the app password. Connect Gmail again." : e instanceof Error ? e.message : "failed" }).catch(() => {});
    return false;
  }
}
