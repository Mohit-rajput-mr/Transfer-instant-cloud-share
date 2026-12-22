"use client";
import { useSyncExternalStore } from "react";
import { CHAT_PART, type ChatThread } from "./chat-shared";

// "Chat with me", in the browser: which conversation this browser has, unread replies (shared by every nav
// button), the way into its page and back, and sending with files. Bytes go straight to R2 through signed links; the site only hands those out.
const KEY = "orbi:chat";
type S = { unread: number };
let state: S = { unread: 0 };
const subs = new Set<() => void>();
const set = (p: Partial<S>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
const OFF: S = { unread: 0 };
export const useChatState = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => state, () => OFF);
/** the void says here whether a file is still being saved: leaving it for the chat page would cut that off */
export const chatStay = { busy: () => false };
let came = false; // the chat page was opened from a page of this site, in this tab
/** onClick of every link to /chat */
export function openChat(e: { preventDefault(): void; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean }) {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  if (chatStay.busy() && window.open("/chat", "_blank")) return e.preventDefault();
  came = true;
}
/** back to where the chat was opened from: the tab behind, the page before, or the start page */
export function leaveChat(home: () => void) {
  if (window.opener) window.close();
  if (!came) return home();
  came = false;
  window.history.back();
}
export const setChatUnread = (unread: number) => {
  if (unread !== state.unread) set({ unread });
};

export function savedChat(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function saveChat(token: string | null) {
  try {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } catch {}
}

export class ChatError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
export type Call = <T = unknown>(action: string, body?: Record<string, unknown>) => Promise<T>;
export const caller = (url: string, who: Record<string, unknown> = {}): Call => async <T,>(action: string, body: Record<string, unknown> = {}) => {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, ...who, action }) }).catch(() => null);
  if (!r) throw new ChatError("No connection. Try again.", 0);
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new ChatError(d?.error ?? "Something went wrong. Try again.", r.status);
  return d as T;
};

function put(url: string, body: Blob, onSent: (n: number) => void) {
  return new Promise<string>((res, rej) => {
    const x = new XMLHttpRequest();
    let quiet = 0 as ReturnType<typeof setTimeout> | 0;
    const arm = () => (clearTimeout(quiet), (quiet = setTimeout(() => x.abort(), 60_000)));
    const fail = () => (clearTimeout(quiet), rej(new ChatError("The upload stopped. Press send to try again.", 0)));
    x.open("PUT", url);
    x.upload.onprogress = (e) => (arm(), onSent(e.loaded));
    x.onload = () => (x.status < 300 ? (clearTimeout(quiet), res((x.getResponseHeader("ETag") ?? "").trim())) : fail());
    x.onerror = x.onabort = fail;
    arm();
    x.send(body);
  });
}

// a file already up stays up when a later step fails: pressing send again does not send its bytes twice
const uploaded = new WeakMap<File, { call: Call; id: string }>();

async function upload(call: Call, file: File, onSent: (n: number) => void) {
  const had = uploaded.get(file);
  if (had?.call === call) return onSent(file.size), had.id;
  const { id, urls } = await call<{ id: string; urls: string[] }>("file", { name: file.name, type: file.type, size: file.size });
  try {
    const sent = urls.map(() => 0), etags: string[] = [];
    let next = 0;
    const lane = async () => {
      while (next < urls.length) {
        const i = next++;
        const part = file.slice(i * CHAT_PART, Math.min(file.size, (i + 1) * CHAT_PART));
        const go = () => put(urls[i], urls.length > 1 ? part : file.slice(0, file.size), (n) => ((sent[i] = n), onSent(Math.min(file.size, sent.reduce((a, b) => a + b, 0)))));
        etags[i] = await go().catch(go);
      }
    };
    await Promise.all([lane(), lane(), lane()]);
    if (urls.length > 1) await call("filedone", { id, etags });
  } catch (e) {
    // its place in the 500 MB is given back
    await call("filedrop", { id }).catch(() => {});
    throw e;
  }
  uploaded.set(file, { call, id });
  return id;
}

export async function deliver(call: Call, text: string, files: File[], onProgress: (share: number) => void) {
  const total = files.reduce((a, f) => a + f.size, 0) || 1;
  let before = 0;
  const ids: string[] = [];
  for (const f of files) {
    ids.push(await upload(call, f, (n) => onProgress((before + n) / total)));
    before += f.size;
  }
  try {
    return await call<{ id: number; first: boolean; mailed?: boolean }>("send", { text, files: ids });
  } catch (e) {
    if (e instanceof ChatError && e.status === 409) files.forEach((f) => uploaded.delete(f));
    throw e;
  }
}

export const readChat = (call: Call, at: { after?: number; before?: number } = {}) => call<ChatThread>("get", at);
