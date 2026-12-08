"use client";
import { GHOST, GHOST_KEY, GHOST_TITLE } from "./ghost";
import { deviceId, homePath, persistentId } from "./client";
import { anonSession, isAnon, newAnonId, setScopedAnon } from "./anon";
import { myArea } from "./where";
import { newSealKey, openSealed, sealTo } from "./seal";

/** This device's pass into a space. Kept in IndexedDB so it is never set up twice. */
export interface SpaceSession {
  slug: string;
  title: string;
  priv: boolean;
  /** Workspace only (set by its creator): always shown in the Work view */
  work?: boolean;
  /** when it closes (ms), learned from the room: past it, it leaves the list by itself */
  ends?: number | null;
  handle: string;
  token: string;
  chan: string;
  /** only on the creator's device */
  owner?: string;
  // anonymous spaces (lib/anon.ts), local only: this device's id in it, the join code and the content key
  // (the key never reaches Orbi: it rides in the link's #fragment)
  anon?: true;
  /** an anonymous space that its 4-character name and a passcode open (lib/space.ts createAnonPassSpace) */
  named?: true;
  anonId?: string;
  code?: string;
  key?: string;
}

// ---- tiny IndexedDB key/value (localStorage fallback when IDB is blocked) ----
const DB = "orbit", STORE = "kv";
let dbp: Promise<IDBDatabase | null> | null = null;
const db = () =>
  (dbp ??= new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch {
      res(null);
    }
  }));

async function kvGet<T>(k: string): Promise<T | null> {
  const d = await db();
  if (!d) {
    try {
      const v = localStorage.getItem(`orbit:kv:${k}`);
      return v ? (JSON.parse(v) as T) : null;
    } catch {
      return null;
    }
  }
  return new Promise((res) => {
    const r = d.transaction(STORE).objectStore(STORE).get(k);
    r.onsuccess = () => res((r.result as T) ?? null);
    r.onerror = () => res(null);
  });
}
async function kvSet(k: string, v: unknown) {
  const d = await db();
  if (!d) {
    try {
      localStorage.setItem(`orbit:kv:${k}`, JSON.stringify(v));
    } catch {}
    return;
  }
  await new Promise<void>((res) => {
    const t = d.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(v, k);
    t.oncomplete = () => res();
    t.onerror = () => res();
  });
}

export const savedSpaces = async () => (await kvGet<SpaceSession[]>("spaces")) ?? [];
export const lastSpace = () => kvGet<string>("current");
export const savedHandle = async () => (await kvGet<string>("handle")) ?? "";
export async function remember(s: SpaceSession) {
  const list = (await savedSpaces()).filter((x) => x.slug !== s.slug);
  await kvSet("spaces", [s, ...list].slice(0, 20));
  // an anonymous alias is never kept as your name
  if (!s.anon) await kvSet("handle", s.handle);
}
export async function forget(slug: string) {
  await kvSet("spaces", (await savedSpaces()).filter((x) => x.slug !== slug));
}
export const setCurrent = (slug: string | null) => kvSet("current", slug);

// ---- the active space, read by the transfer code ----
let active: SpaceSession | null = null;
export const setActiveSpace = (s: SpaceSession | null) => {
  active = s;
  setScopedAnon(s?.anon ? s.anonId ?? null : null);
};
/** the id a space knows this device by: its own throwaway one in an anonymous space */
const idFor = (s: SpaceSession) => (s.anon && s.anonId ? s.anonId : persistentId());
/** Fields every space-aware request carries. */
/** (and the area this device is in: what it posts in the public void belongs there, lib/area.ts; never while anonymous) */
export const spaceBody = () => ({
  ...(active ? { space: active.slug, spaceToken: active.token } : null),
  deviceId: deviceId(),
  ...(isAnon() ? { anon: true as const } : { area: myArea() || undefined }),
});
export const spaceHeaders = (): Record<string, string> => (active ? { "x-device": deviceId(), "x-space-token": active.token } : {});

async function post<T>(url: string, body: unknown, extra: Record<string, string> = {}): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...extra }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error ?? "Something went wrong"), { status: r.status, needPass: !!d.needPass });
  return d as T;
}

export type SpaceHit = { slug: string; title: string; priv: boolean; /** the creator's name in it */ host?: string | null };
export const searchSpaces = async (q: string) =>
  ((await (await fetch(`/api/spaces?q=${encodeURIComponent(q)}`)).json().catch(() => ({ items: [] }))) as { items: SpaceHit[] }).items ?? [];
// a workspace made while logged in is kept on that account for good; without one it closes after 4 hours
export const createSpace = async (title: string, handle: string, priv: boolean, pass: string, work = false) =>
  post<SpaceSession>("/api/spaces", { title, handle, priv, pass, work, deviceId: persistentId() }, work ? await (await import("./auth")).authHeader() : {});
export const joinSpace = (slug: string, handle: string, pass?: string) =>
  post<SpaceSession>(`/api/spaces/${slug}/join`, { handle, pass, deviceId: persistentId() });
export type SpaceInfo = {
  title: string; priv: boolean; work?: boolean; handle: string; chan: string; owner: boolean; host?: string | null; members: { id: string; handle: string; you: boolean }[];
  anon?: boolean;
  /** when it closes (ms; null: never) */
  ends?: number | null;
  /** a workspace kept on an account: it never closes */
  kept?: boolean;
};
/** the creator, logged in, keeps a 4-hour workspace on their account for good (owner 2026-12-08) */
export const keepWorkspace = async (s: SpaceSession) =>
  post<{ ok: true }>(`/api/spaces/${s.slug}/keep`, { deviceId: idFor(s), token: s.token, owner: s.owner }, await (await import("./auth")).authHeader());
export const enterSpace = (s: SpaceSession) => post<SpaceInfo>(`/api/spaces/${s.slug}/enter`, { deviceId: idFor(s), token: s.token, owner: s.owner });
export const kickMember = (s: SpaceSession, target: string) =>
  post(`/api/spaces/${s.slug}/kick`, { deviceId: idFor(s), token: s.token, owner: s.owner, target });
export const leaveSpace = (s: SpaceSession) => post(`/api/spaces/${s.slug}/leave`, { deviceId: idFor(s), token: s.token }).catch(() => null);

// ---- anonymous spaces: a random title, code and key; one link carries the code and the key ----
const AZ = "abcdefghijklmnopqrstuvwxyz0123456789";
const code12 = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => AZ[b % 36]).join("");
const key22 = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export async function createAnonSpace(): Promise<SpaceSession> {
  const anonId = newAnonId(), code = code12(), key = key22();
  const s = await post<SpaceSession>("/api/spaces", { anon: true, pass: code, deviceId: anonId, sid: anonSession()?.id });
  return { ...s, anon: true, anonId, code, key };
}
export async function joinAnonSpace(slug: string, code: string, key: string): Promise<SpaceSession> {
  const anonId = newAnonId();
  const s = await post<SpaceSession>(`/api/spaces/${slug}/join`, { anon: true, pass: code, deviceId: anonId });
  return { ...s, anon: true, anonId, code, key };
}
/** into Ghost World (lib/ghost.ts): no code, no passcode, a fresh alias each time */
export async function joinGhost(): Promise<SpaceSession> {
  const anonId = newAnonId();
  const s = await post<SpaceSession>(`/api/spaces/${GHOST}/join`, { anon: true, deviceId: anonId });
  return { ...s, title: GHOST_TITLE, anon: true, anonId, code: "", key: GHOST_KEY };
}
// ---- anonymous spaces with a name and a passcode: a 4-character name (the slug's own 4, so knocking works too) and a
// passcode the creator picks. The passcode never leaves the browser: it is stretched (PBKDF2, salted with the name) into
// the join code the server checks and, separately, into the content key, which the server never gets.
export const ANON_NAME_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
export const ANON_PASS_MIN = 6;
export const anonName = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ANON_NAME_CHARS[b % ANON_NAME_CHARS.length]).join("");
export const cleanAnonName = (s: string) => s.toLowerCase().trim().replace(/^anon(ymous)?[-·\s]*/, "").replace(/[^a-z0-9]/g, "").slice(0, 4);
export async function passKeys(name: string, pass: string): Promise<{ code: string; key: string }> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = (use: string, n: number) =>
    crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(`orbit-anon-${use}:${name.toLowerCase()}`), iterations: 310_000 }, base, n * 8).then((b) => new Uint8Array(b));
  const [c, k] = await Promise.all([bits("join", 12), bits("key", 16)]);
  const code = Array.from(c, (b) => b.toString(16).padStart(2, "0")).join("");
  const key = btoa(String.fromCharCode(...k)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { code, key };
}
// stretching the passcode is the slow part of opening a space (PBKDF2, most of a second on a phone): it starts while the
// passcode is typed (warmPassKeys), so pressing Enter only waits for the server
const keyMemo = new Map<string, Promise<{ code: string; key: string }>>();
export function warmPassKeys(name: string, pass: string) {
  const n = cleanAnonName(name), id = `${n}\n${pass}`;
  let p = keyMemo.get(id);
  if (!p) {
    if (keyMemo.size > 8) keyMemo.clear();
    p = passKeys(n, pass);
    p.catch(() => keyMemo.delete(id));
    keyMemo.set(id, p);
  }
  return p;
}
// the live check's answer, reused by the join a moment later (no second lookup)
const liveSlugs = new Map<string, { at: number; slugs: string[] }>();
/** a new anonymous space that a name and a passcode open (and its link, like any anonymous space) */
export async function createAnonPassSpace(pass: string): Promise<SpaceSession> {
  for (let i = 0; i < 5; i++) {
    const name = anonName(), anonId = newAnonId();
    const { code, key } = await passKeys(name, pass);
    try {
      const s = await post<SpaceSession>("/api/spaces", { anon: true, name, pass: code, deviceId: anonId, sid: anonSession()?.id });
      return { ...s, anon: true, named: true, anonId, code, key };
    } catch (e) {
      if ((e as { status?: number }).status !== 409) throw e;
    }
  }
  throw new Error("Couldn't find a free name, try again");
}
/** is an anonymous space with this 4-character name live right now? (null: couldn't tell) */
export async function anonLive(name: string): Promise<boolean | null> {
  const n = cleanAnonName(name);
  if (n.length !== 4) return false;
  const r = await fetch(`/api/anon-find?name=${n}`, { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const slugs = ((await r.json().catch(() => null)) as { slugs?: string[] } | null)?.slugs ?? [];
  liveSlugs.set(n, { at: Date.now(), slugs });
  return slugs.length > 0;
}
/** step into an anonymous space with its name and passcode */
export async function joinAnonByName(name: string, pass: string): Promise<SpaceSession> {
  const n = cleanAnonName(name);
  const keys = warmPassKeys(n, pass);
  const seen = liveSlugs.get(n);
  let slugs = seen && seen.slugs.length && Date.now() - seen.at < 120_000 ? seen.slugs : null;
  if (!slugs) {
    const r = await fetch(`/api/anon-find?name=${n}`, { cache: "no-store" }).catch(() => null);
    slugs = ((await r?.json().catch(() => null)) as { slugs?: string[] } | null)?.slugs ?? [];
    if (!r?.ok) throw new Error("Couldn't look that name up, try again");
    if (!slugs.length) throw new Error(`No live anonymous space called ${n.toUpperCase()}`);
  }
  const { code, key } = await keys;
  let last: Error | null = null;
  for (const slug of slugs) {
    try {
      return { ...(await joinAnonSpace(slug, code, key)), named: true };
    } catch (e) {
      last = e as Error;
      if ((e as { status?: number }).status === 429) break;
    }
  }
  throw last && (last as { status?: number }).status === 429 ? last : new Error("Wrong name or passcode");
}

/** the only way in: the code and the key sit after the #, which browsers never send to a server */
export const anonLink = (s: SpaceSession) => `${location.origin}${homePath()}?space=${s.slug}#j=${s.code}&k=${s.key}`;
/** the key "open" files in the active anonymous space are encrypted with (instead of the well-known OPEN_PASS) */
export const spaceOpenPass = () => (active?.anon && active.key ? `orbit:space:${active.key}` : null);
/** the anonymous space's title from its slug, before anything is asked of the server */
export const anonTitle = (slug: string) => "Anonymous · " + slug.slice(5, 9).toUpperCase();

// ---- knocking on an anonymous space with its 4 letters (supabase/migrations/022_knocks.sql) ----
// The knocker makes a one-time ECDH key pair and sends only the public half. Someone inside taps Let in and their
// browser seals the invite (code + key) to it; the server only ever holds the sealed box.
export type Knock = { id: string; title: string; priv: CryptoKey };
export async function knock(code: string): Promise<Knock> {
  const k = await newSealKey();
  const r = await post<{ id: string; title: string }>("/api/knock", { code, pub: k.pub });
  return { ...r, priv: k.priv };
}
/** the knocker's wait: let in (and in the space), turned away, or the knock ran out */
export async function knockState(k: Knock): Promise<{ status: "wait" | "no" | "gone" } | { status: "in"; space: SpaceSession }> {
  const d = await fetch(`/api/knock/${k.id}`, { cache: "no-store" }).then((r) => r.json()).catch(() => ({ status: "wait" }));
  if (d.status !== "in") return { status: d.status === "no" || d.status === "gone" ? d.status : "wait" };
  const inv = await openSealed<{ code: string; key: string }>(k.priv, d.box);
  return { status: "in", space: await joinAnonSpace(d.slug, inv.code, inv.key) };
}

export type Knocker = { id: string; pub: string; at: string };
/** inside an anonymous space: who is knocking right now */
export const knocksAt = async (s: SpaceSession) =>
  (await post<{ knocks: Knocker[] }>(`/api/spaces/${s.slug}/knocks`, { deviceId: idFor(s), token: s.token })).knocks ?? [];
export async function answerKnock(s: SpaceSession, k: Knocker, allow: boolean) {
  let box: string | null = null;
  if (allow) {
    if (!s.code || !s.key) throw new Error("This device doesn't hold the invite");
    box = await sealTo(k.pub, { code: s.code, key: s.key });
  }
  return post<{ ok: boolean }>(`/api/spaces/${s.slug}/knocks`, { deviceId: idFor(s), token: s.token, id: k.id, allow, box });
}
