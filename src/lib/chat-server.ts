import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { clean, newId, rpc } from "./server";
import { CHAT_BYTES, CHAT_FILES, CHAT_TEXT, chatParts, isChatPic, validChatId, type ChatFile, type ChatThread } from "./chat-shared";
import { abortMultipart, completeMultipart, presign, r2On, removeObjects, startMultipart, storedSize } from "./r2";
import { sendMail } from "./mail";
import { SITE } from "./seo";

// The owner's chat (migration 048). One conversation = one id; its private link carries id + a keyed hash of it, so the
// link can be made again for every email and is never stored. Text is sealed before it reaches the database.
type Who = "v" | "o";

const SECRET = () => process.env.ORBIT_SECRET!;
const key = () => createHash("sha256").update(`${SECRET()}:chat-text`).digest();
export const sealText = (s: string) => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(s, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
};
export const openText = (v: unknown) => {
  if (typeof v !== "string" || !v) return "";
  try {
    const b = Buffer.from(v, "base64");
    const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return "";
  }
};

const sig = (id: string) => createHmac("sha256", SECRET()).update(`chat:${id}`).digest("hex").slice(0, 32);
export const chatToken = (id: string) => `${id}-${sig(id)}`;
/** the conversation a link opens, or null */
export function chatOf(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const [id, s, ...rest] = token.split("-");
  if (rest.length || !validChatId(id) || !/^[0-9a-f]{32}$/.test(s ?? "")) return null;
  return timingSafeEqual(Buffer.from(s), Buffer.from(sig(id))) ? id : null;
}
export const chatLink = (id: string) => `${SITE}/chat/${chatToken(id)}`;

const objKey = (chat: string, id: string) => `chat/${chat}/${id}`;
export const removeChatFiles = (chat: string, ids: string[]) => removeObjects(ids.map((id) => objKey(chat, id)));

const no = (error: string, status: number) => NextResponse.json({ error }, { status });
const yes = (d: unknown) => NextResponse.json(d, { headers: { "Cache-Control": "no-store" } });
type FileRow = ChatFile & { who: Who; upload: string | null; sent: boolean };
const fileOf = (chat: string, id: unknown) => (validChatId(id) ? rpc<FileRow | null>("orbit_chat_file_get", { p_chat: chat, p_id: id }) : Promise.resolve(null));

/** what either side can do in a conversation it may open: read, send, add or take back a file */
export async function chatAction(chat: string, who: Who, b: Record<string, unknown>) {
  if (b.action === "get" || b.action === "peek") {
    const num = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);
    const r = await rpc<(Omit<ChatThread, "msgs"> & { msgs?: { id: number; who: Who; body: string; at: string; files: ChatFile[] }[] }) | null>("orbit_chat_get", {
      p_chat: chat, p_who: who, p_after: num(b.after), p_before: num(b.before), p_peek: b.action === "peek",
    });
    if (!r) return no("This chat was removed.", 404);
    return yes({ ...r, msgs: r.msgs?.map(({ body, ...m }) => ({ ...m, text: openText(body) })) });
  }

  if (b.action === "file") {
    const size = Number(b.size);
    const name = clean(b.name, 200) || "file";
    if (!Number.isSafeInteger(size) || size < 1) return no("That file is empty.", 400);
    if (size > CHAT_BYTES) return no("Files here can be up to 500 MB.", 413);
    if (!r2On()) return no("Files can't be attached right now. Send your message without it.", 503);
    const id = newId(12);
    const parts = chatParts(size);
    const upload = parts > 1 ? await startMultipart(objKey(chat, id)) : null;
    const ok = await rpc<string>("orbit_chat_file_add", { p_chat: chat, p_who: who, p: { id, name, type: clean(b.type, 100), size: String(size), upload } });
    if (ok !== "ok") {
      if (upload) await abortMultipart(objKey(chat, id), upload);
      if (ok === "gone") return no("This chat was removed.", 404);
      return no(ok === "full" ? "This chat's files are at 500 MB. Send a smaller file, or an Orbi link." : "File storage is full right now. Send your message without the file.", 413);
    }
    const urls = upload
      ? await Promise.all(Array.from({ length: parts }, (_, i) => presign("PUT", objKey(chat, id), { partNumber: String(i + 1), uploadId: upload }, 6 * 3600)))
      : [await presign("PUT", objKey(chat, id), {}, 6 * 3600)];
    return yes({ id, urls });
  }

  if (b.action === "filedone") {
    const f = await fileOf(chat, b.id);
    if (!f || f.who !== who) return no("That file is gone.", 404);
    if (f.upload) {
      if (!Array.isArray(b.etags) || b.etags.length !== chatParts(f.size) || !b.etags.every((e) => typeof e === "string" && e.length < 200)) return no("bad parts", 400);
      await completeMultipart(objKey(chat, f.id), f.upload, b.etags as string[]);
    }
    return yes({ ok: true });
  }

  if (b.action === "filedrop") {
    const f = await fileOf(chat, b.id);
    if (f && (await rpc<boolean>("orbit_chat_file_drop", { p_chat: chat, p_who: who, p_id: f.id }))) {
      if (f.upload) await abortMultipart(objKey(chat, f.id), f.upload);
      await removeChatFiles(chat, [f.id]);
    }
    return yes({ ok: true });
  }

  if (b.action === "send") {
    const text = typeof b.text === "string" ? b.text.replace(/\r\n/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : "";
    if (text.length > CHAT_TEXT) return no(`Messages can be up to ${CHAT_TEXT} characters.`, 400);
    const ids = Array.isArray(b.files) ? [...new Set(b.files)].filter(validChatId) : [];
    if (ids.length > CHAT_FILES) return no(`Up to ${CHAT_FILES} files in one message.`, 400);
    if (!text && !ids.length) return no("Write something first.", 400);
    // the declared size is what the limits counted: a stored file of any other size is refused and removed
    const files = await Promise.all(ids.map((id) => fileOf(chat, id)));
    for (const f of files) {
      if (!f || f.sent || f.who !== who) return no("A file didn't arrive. Attach it again.", 409);
      if ((await storedSize(objKey(chat, f.id))) !== f.size) {
        await rpc("orbit_chat_file_drop", { p_chat: chat, p_who: who, p_id: f.id });
        await removeChatFiles(chat, [f.id]);
        return no(`"${f.name}" didn't arrive completely. Attach it again.`, 409);
      }
    }
    const preview = text ? text.replace(/\s+/g, " ").slice(0, 90) : files.length === 1 ? files[0]!.name.slice(0, 90) : `${files.length} files`;
    const r = await rpc<{ error?: string; id: number; first: boolean; mail: boolean; fn: string; ln: string; email: string }>("orbit_chat_post", {
      p_chat: chat, p_who: who, p_body: text ? sealText(text) : null, p_preview: sealText(preview), p_files: ids,
    });
    if (r.error) return r.error === "gone" ? no("This chat was removed.", 404) : no("That's a lot at once. Wait a minute, then send again.", 429);
    const person = { id: chat, first: r.fn, last: r.ln, email: r.email };
    // the visitor is told their link was emailed only when it was, so the first message waits for the mail
    const [welcomed] = await Promise.all([
      who === "v" && r.first ? mailWelcome(person) : undefined,
      r.mail ? (who === "v" ? mailOwner(person, r.first, text, files.map((f) => f!.name)) : mailReply(person)) : undefined,
    ]);
    return yes({ id: r.id, first: r.first, mailed: welcomed });
  }
  return no("bad request", 400);
}

/** a sent file: a short-lived R2 link (pictures open in place, anything else downloads) */
export async function chatFile(chat: string, id: string | null, save: boolean) {
  const f = await fileOf(chat, id);
  if (!f || !r2On() || (await storedSize(objKey(chat, f.id))) === null) return new NextResponse("This file is no longer available.", { status: 404 });
  const pic = isChatPic(f.type);
  const url = await presign("GET", objKey(chat, f.id), {
    "response-content-type": pic ? f.type : "application/octet-stream",
    "response-content-disposition": `${pic && !save ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
  }, 3600);
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, max-age=3000", "Referrer-Policy": "no-referrer" } });
}

// ---- the emails ----
interface Person { id: string; first: string; last: string; email: string }
const mailWelcome = (p: Person) =>
  sendMail([p.email], `Thank you for contacting me, ${p.first}`, {
    title: `Thank you for contacting me, ${p.first}.`,
    lines: ["I got your message. Give me a little time: I will reply as soon as I'm back.", "This is your own private link. Open it on any device to read my reply and keep chatting. Don't share it: whoever has it can read this chat."],
    button: ["Open my chat", chatLink(p.id)],
    foot: "You get this because this address was entered in the chat on orbitransfer.com. Wasn't you? Ignore it.",
  });
const mailReply = (p: Person) =>
  sendMail([p.email], `${p.first}, I replied to you`, {
    title: `Hi ${p.first}, you have a reply.`,
    lines: ["I answered you in our chat on Orbi Transfer. It's the same private link as before."],
    button: ["Read and reply", chatLink(p.id)],
    foot: "Please answer in the chat, not to this email.",
  });
async function mailOwner(p: Person, first: boolean, text: string, files: string[]) {
  const to = (await rpc<string>("orbit_chat_notify", {}).catch(() => "")).split(/[\s,;]+/).filter(Boolean);
  if (!to.length) return false;
  return sendMail(to, `${first ? "New chat" : "New message"}: ${p.first} ${p.last}`, {
    title: `${p.first} ${p.last} ${first ? "started a chat" : "wrote to you"}`,
    lines: [p.email, ...(text ? [text.length > 600 ? `${text.slice(0, 600)}…` : text] : []), ...(files.length ? [`Files: ${files.join(", ")}`] : [])],
    button: ["Reply in HQ", `${SITE}/admin/chat?c=${p.id}`],
    foot: "Sent by the chat on orbitransfer.com.",
  });
}

/** every 5 minutes (/api/reap): emails for messages still unread, files that never became a message */
export async function chatSweep() {
  const r = await rpc<{ files: { chat: string; id: string; upload: string | null }[]; owner: Person[]; visitor: Person[] }>("orbit_chat_sweep", {});
  await Promise.all(r.files.map(async (f) => {
    if (f.upload) await abortMultipart(objKey(f.chat, f.id), f.upload);
    await removeChatFiles(f.chat, [f.id]);
  }));
  for (const p of r.visitor) await mailReply(p);
  for (const p of r.owner) await mailOwner(p, false, "", []);
}
