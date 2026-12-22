// "Chat with me" (owner 2026-12-22): what the visitor's panel, HQ and the server agree on.
export const CHAT_BYTES = 500 * 1024 ** 2; // all files of one conversation together (migration 048 enforces it)
export const CHAT_FILES = 10; // per message
export const CHAT_TEXT = 4000;
/** bigger files go up in parts of this size (R2 wants every part but the last to be the same size, 5 MB or more) */
export const CHAT_PART = 16 * 1024 ** 2;
export const chatParts = (size: number) => Math.max(1, Math.ceil(size / CHAT_PART));

export interface ChatFile { id: string; name: string; type: string; size: number }
export interface ChatMsg { id: number; who: "v" | "o"; text: string; at: string; files: ChatFile[] }
export interface ChatThread { first: string; last: string; email: string; created: string; msgs: ChatMsg[]; seen: string | null; bytes: number; online: boolean }
export interface ChatRow { id: string; first: string; last: string; email: string; created_at: string; last_at: string; last_who: "v" | "o"; preview: string; unread: number; online: boolean }

/** A person's name as typed, or "" when it can't be one. No links, digits or symbols: it is printed in emails that go
 *  to whatever address was typed, so it must never carry someone else's message. */
export function chatName(v: unknown) {
  if (typeof v !== "string") return "";
  const s = v.normalize("NFC").replace(/\s+/g, " ").trim();
  return s.length <= 40 && /^[\p{L}\p{M}][\p{L}\p{M}'’ -]*\.?$/u.test(s) ? s : "";
}
export function chatEmail(v: unknown) {
  if (typeof v !== "string") return "";
  const s = v.trim().toLowerCase();
  return s.length <= 254 && /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s) && !s.includes("..") ? s : "";
}
/** pictures shown in the chat itself; everything else is a file to download (never SVG or HTML: those can run code) */
export const isChatPic = (type: string) => /^image\/(png|jpe?g|gif|webp|avif)$/.test(type);
export const validChatId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{12}$/.test(v);
