"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LuDownload, LuFile, LuPaperclip, LuSendHorizontal, LuX } from "react-icons/lu";
import { ChatError, deliver, readChat, type Call } from "@/lib/chat";
import { CHAT_BYTES, CHAT_FILES, CHAT_TEXT, isChatPic, type ChatFile, type ChatMsg, type ChatThread } from "@/lib/chat-shared";
import { formatBytes } from "@/lib/client";
import "./chat.css";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const day = (iso: string) => {
  const d = new Date(iso), n = new Date();
  if (d.toDateString() === n.toDateString()) return "Today";
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() !== n.getFullYear() && { year: "numeric" }) });
};

/** addresses become links; nothing else in a message is ever markup */
const linked = (s: string) =>
  s.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]'])/g).map((p, i) => (i % 2 ? <a key={i} href={p} target="_blank" rel="noopener noreferrer nofollow">{p}</a> : p));

function File1({ f, url }: { f: ChatFile; url: (id: string, save?: boolean) => string }) {
  const [gone, setGone] = useState(false);
  if (isChatPic(f.type) && !gone)
    return (
      <a className="ch-pic" href={url(f.id)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${f.name}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a private, signed link */}
        <img src={url(f.id)} alt={f.name} loading="lazy" onError={() => setGone(true)} />
      </a>
    );
  return (
    <a className="ch-file" href={url(f.id, true)} target="_blank" rel="noopener noreferrer">
      <LuFile aria-hidden />
      <span><b>{f.name}</b><small>{formatBytes(f.size)}</small></span>
      <LuDownload aria-label="Download" />
    </a>
  );
}

/** Keeps one conversation fresh: every 3 s while something is going on, every 10 s when quiet, never in a hidden tab. */
export function useThread(call: Call | null, onGone?: () => void) {
  const [t, setT] = useState<ChatThread | null>(null);
  const [err, setErr] = useState("");
  const [older, setOlder] = useState(false);
  const last = useRef(0), busyUntil = useRef(0), now = useRef<() => void>(() => {});
  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; }, [onGone]);
  const merge = useCallback((a: ChatMsg[], b: ChatMsg[]) => [...new Map([...a, ...b].map((m) => [m.id, m])).values()].sort((x, y) => x.id - y.id), []);

  useEffect(() => {
    last.current = 0;
    setT(null);
    setErr("");
    setOlder(false);
    if (!call) return;
    let on = true, timer = 0 as ReturnType<typeof setTimeout> | 0, running = false, again = false;
    busyUntil.current = Date.now() + 120_000;
    const tick = async () => {
      clearTimeout(timer);
      if (running) return void (again = true);
      if (!on || document.hidden) return;
      running = true;
      try {
        const first = !last.current;
        const r = await readChat(call, first ? {} : { after: last.current });
        if (!on) return;
        if (r.msgs.length) {
          last.current = r.msgs[r.msgs.length - 1].id;
          busyUntil.current = Date.now() + 120_000;
        }
        if (first) setOlder(r.msgs.length === 50);
        setT((p) => ({ ...r, msgs: merge(p?.msgs ?? [], r.msgs) }));
        setErr("");
      } catch (e) {
        if (!on) return;
        if (e instanceof ChatError && e.status === 404) return gone.current?.();
        setErr(e instanceof ChatError ? e.message : "No connection. Trying again…");
      } finally {
        running = false;
        if (on) {
          timer = setTimeout(tick, again ? 0 : Date.now() < busyUntil.current ? 3000 : 10_000);
          again = false;
        }
      }
    };
    const show = () => !document.hidden && tick();
    now.current = () => ((busyUntil.current = Date.now() + 120_000), void tick());
    void tick();
    document.addEventListener("visibilitychange", show);
    return () => {
      on = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", show);
    };
  }, [call, merge]);

  const more = useCallback(async () => {
    const first = t?.msgs[0]?.id;
    if (!call || !first) return;
    const r = await readChat(call, { before: first });
    setOlder(r.msgs.length === 50);
    setT((p) => (p ? { ...p, msgs: merge(r.msgs, p.msgs) } : p));
  }, [call, t, merge]);
  return { t, err, older, more, refresh: useCallback(() => now.current(), []) };
}

/** the scrolling messages */
export function Messages({ me, t, older, onMore, fileUrl, children }: { me: "v" | "o"; t: ChatThread; older: boolean; onMore: () => Promise<void>; fileUrl: (id: string, save?: boolean) => string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true), anchor = useRef<{ h: number; top: number } | null>(null), loading = useRef(false);
  const newest = t.msgs[t.msgs.length - 1]?.id, oldest = t.msgs[0]?.id;
  // new messages keep the bottom in view (unless you scrolled up to read); older ones keep your place
  useLayoutEffect(() => {
    const el = box.current!;
    if (anchor.current) {
      el.scrollTop = anchor.current.top + el.scrollHeight - anchor.current.h;
      anchor.current = null;
    } else if (stick.current || t.msgs[t.msgs.length - 1]?.who === me) el.scrollTop = el.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the list grows at either end
  }, [newest, oldest]);
  // pictures arrive after the text: stay at the bottom while they do
  useEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => stick.current && (el.scrollTop = el.scrollHeight));
    ro.observe(el.firstElementChild!);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scroll = async () => {
    const el = box.current!;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (el.scrollTop > 80 || !older || loading.current) return;
    loading.current = true;
    anchor.current = { h: el.scrollHeight, top: el.scrollTop };
    await onMore().catch(() => (anchor.current = null));
    loading.current = false;
  };
  const mine = t.msgs.filter((m) => m.who === me).at(-1);
  const seen = mine && mine.id === newest && t.seen && Date.parse(t.seen) >= Date.parse(mine.at);
  return (
    <div className="ch-log" ref={box} onScroll={scroll} role="log" aria-label="Messages" tabIndex={0}>
      <div className="ch-log-in">
        {older && <p className="ch-note">Loading earlier messages…</p>}
        {t.msgs.map((m, i) => {
          const p = t.msgs[i - 1];
          const newDay = !p || new Date(p.at).toDateString() !== new Date(m.at).toDateString();
          return (
            <div key={m.id} className="ch-item">
              {newDay && <p className="ch-day">{day(m.at)}</p>}
              <div className={`ch-msg ${m.who === me ? "me" : "them"}`}>
                {m.files.map((f) => <File1 key={f.id} f={f} url={fileUrl} />)}
                {m.text && <p className="ch-text">{linked(m.text)}</p>}
                <time dateTime={m.at}>{time(m.at)}{m === mine && seen ? " · Seen" : ""}</time>
              </div>
            </div>
          );
        })}
        {children}
      </div>
    </div>
  );
}

/** Text + files. `onSend` gets them with a progress callback; what was typed stays until it worked. */
export function Composer({ onSend, placeholder, room = CHAT_BYTES, draft, autoFocus }: {
  onSend: (text: string, files: File[], progress: (share: number) => void) => Promise<void | false>;
  placeholder: string;
  /** bytes of files this chat still has room for */
  room?: number;
  /** a line to start from (the quick questions) */
  draft?: { text: string; n: number };
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(""), [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false), [share, setShare] = useState(0), [err, setErr] = useState(""), [over, setOver] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null), pick = useRef<HTMLInputElement>(null), touch = useRef(false);
  useEffect(() => {
    touch.current = matchMedia("(pointer: coarse)").matches;
    if (autoFocus && !touch.current) area.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  useEffect(() => {
    if (!draft) return;
    setText(draft.text);
    area.current?.focus();
  }, [draft]);
  useLayoutEffect(() => {
    const a = area.current!;
    a.style.height = "auto";
    a.style.height = `${Math.min(a.scrollHeight, 140)}px`;
  }, [text]);

  const add = (list: Iterable<File>) => {
    const all = [...files, ...list];
    if (all.some((f) => !f.size)) return setErr("That file is empty (or a folder). Zip a folder first.");
    if (all.length > CHAT_FILES) return setErr(`Up to ${CHAT_FILES} files in one message.`);
    if (all.reduce((a, f) => a + f.size, 0) > room) return setErr(room < CHAT_BYTES ? `This chat has ${formatBytes(Math.max(0, room))} left of its 500 MB.` : "Files here can be up to 500 MB in total.");
    setErr("");
    setFiles(all);
  };
  // files dropped anywhere on the page belong to the message
  const drop = useRef(add);
  useEffect(() => {
    drop.current = (l) => void (!busy && add(l));
  });
  useEffect(() => {
    const has = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const over = (e: DragEvent) => has(e) && (e.preventDefault(), setOver(true));
    const out = (e: DragEvent) => !e.relatedTarget && setOver(false);
    const put = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      setOver(false);
      drop.current(e.dataTransfer!.files);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", out);
    window.addEventListener("drop", put);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", out);
      window.removeEventListener("drop", put);
    };
  }, []);
  const send = async () => {
    if (busy || (!text.trim() && !files.length)) return;
    setBusy(true);
    setErr("");
    setShare(0);
    try {
      if ((await onSend(text.trim(), files, setShare)) !== false) {
        setText("");
        setFiles([]);
      }
    } catch (e) {
      setErr(e instanceof ChatError ? e.message : "That didn't send. Try again.");
    }
    setBusy(false);
    if (!touch.current) area.current?.focus({ preventScroll: true });
  };
  return (
    <form
      className={`ch-comp${over ? " over" : ""}`}
      onSubmit={(e) => (e.preventDefault(), void send())}
      onPaste={(e) => {
        if (e.clipboardData.files.length && !busy) (e.preventDefault(), add(e.clipboardData.files));
      }}
    >
      {err && <p className="ch-err" role="alert">{err}</p>}
      {files.length > 0 && (
        <ul className="ch-up">
          {files.map((f, i) => (
            <li key={`${f.name}${i}`}>
              <LuFile aria-hidden /><span>{f.name}</span><small>{formatBytes(f.size)}</small>
              {!busy && <button type="button" onClick={() => setFiles(files.filter((x) => x !== f))} aria-label={`Remove ${f.name}`}><LuX /></button>}
            </li>
          ))}
        </ul>
      )}
      {busy && files.length > 0 && <div className="ch-bar" role="progressbar" aria-label="Uploading" aria-valuenow={Math.round(share * 100)}><i style={{ scale: `${share} 1` }} /></div>}
      <div className="ch-row">
        <button type="button" className="ch-ic" onClick={() => pick.current?.click()} disabled={busy} aria-label="Attach pictures or files" title="Attach pictures or files (up to 500 MB)"><LuPaperclip /></button>
        <input ref={pick} type="file" multiple hidden onChange={(e) => (e.target.files && add(e.target.files), (e.target.value = ""))} />
        <textarea
          ref={area} rows={1} value={text} maxLength={CHAT_TEXT} placeholder={placeholder} aria-label="Your message" readOnly={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !touch.current) (e.preventDefault(), void send());
          }}
        />
        <button type="submit" className="ch-ic go" disabled={busy || (!text.trim() && !files.length)} aria-label={busy ? "Sending" : "Send"}><LuSendHorizontal /></button>
      </div>
    </form>
  );
}

export const sender = (call: Call, after: (r: { first: boolean; mailed?: boolean }) => void) => async (text: string, files: File[], progress: (n: number) => void) => after(await deliver(call, text, files, progress));
