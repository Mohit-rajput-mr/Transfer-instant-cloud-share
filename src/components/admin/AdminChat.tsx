"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LuArrowLeft, LuBell, LuCheck, LuTrash2, LuX } from "react-icons/lu";
import { Composer, Messages, sender, useThread } from "@/components/chat/Thread";
import { caller, ChatError } from "@/lib/chat";
import { CHAT_BYTES, type ChatRow } from "@/lib/chat-shared";
import { formatBytes } from "@/lib/client";

// HQ "Chat": everyone who wrote through "Chat with me", newest first, and the open conversation next to it.
// The list loads 40 at a time as it scrolls. While this page is open visitors see "Online now".
type List = { chats: ChatRow[]; total: number; unread: number; mailOn: boolean; mailUser: string; state: { notify: string; sent: number; error: string | null } };
const api = caller("/api/admin/chat");
const when = (iso: string) => {
  const d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
};

export default function AdminChat() {
  const [d, setD] = useState<List | null>(null);
  const [rest, setRest] = useState<ChatRow[]>([]); // pages after the first
  const [end, setEnd] = useState(false);
  const [q, setQ] = useState(""), [ask, setAsk] = useState(""), [unread, setUnread] = useState(false);
  const [err, setErr] = useState(""), [open, setOpen] = useState<string | null>(null), [setup, setSetup] = useState(false), [gmail, setGmail] = useState(false);

  // an email's "Reply in HQ" link opens its chat (?c=)
  // ?gmail opens the window for the app password
  useEffect(() => {
    const u = new URLSearchParams(location.search);
    setOpen(u.get("c"));
    setGmail(u.has("gmail"));
  }, []);
  const pick = (id: string | null) => {
    setOpen(id);
    history.replaceState(history.state, "", id ? `?c=${id}` : location.pathname);
  };
  useEffect(() => {
    const t = setTimeout(() => setAsk(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(() => api<List>("list", { q: ask, unread }).then((r) => (setD(r), setErr("")), (e: ChatError) => setErr(e.status === 401 ? "Your HQ session ended. Reload to sign in." : e.message)), [ask, unread]);
  useEffect(() => {
    setRest([]);
    setEnd(false);
    void load();
    const tick = () => !document.hidden && void load();
    const t = setInterval(tick, 5000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);
  useEffect(() => {
    document.title = `${d?.unread ? `(${d.unread}) ` : ""}Chat · Mission HQ`;
  }, [d?.unread]);

  const rows = useMemo(() => {
    const seen = new Set<string>();
    return [...(d?.chats ?? []), ...rest].filter((c) => !seen.has(c.id) && seen.add(c.id));
  }, [d, rest]);
  const loading = useRef(false);
  const more = async (el: HTMLElement) => {
    const last = rows[rows.length - 1];
    if (loading.current || end || rows.length < 40 || !last || el.scrollHeight - el.scrollTop - el.clientHeight > 300) return;
    loading.current = true;
    const r = await api<List>("list", { q: ask, unread, at: last.last_at, id: last.id }).catch(() => null);
    if (r) {
      setRest((p) => [...p, ...r.chats]);
      setEnd(r.chats.length < 40);
    }
    loading.current = false;
  };

  return (
    <div className={`hqc${open ? " has" : ""}`}>
      <section className="hqc-list" aria-label="People">
        <div className="hqc-tools">
          <input className="hq-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search name or email" />
          <div className="hqc-tabs">
            <button className={unread ? "" : "on"} onClick={() => setUnread(false)}>All {d?.total ?? ""}</button>
            <button className={unread ? "on" : ""} onClick={() => setUnread(true)}>Unread {d?.unread ?? ""}</button>
            <button className={setup ? "on" : ""} onClick={() => setSetup(!setup)} aria-expanded={setup} aria-label="Email alerts" title="Email alerts"><LuBell /></button>
          </div>
          {d && !d.mailOn && <p className="hqc-warn">Emails are off. <button onClick={() => setGmail(true)}>Connect Gmail</button></p>}
          {d?.mailOn && d.state.error && <p className="hqc-warn">Last email problem: {d.state.error} <button onClick={() => setGmail(true)}>Connect Gmail</button></p>}
          {setup && d && <Alerts notify={d.state.notify} sent={d.state.sent} onSaved={load} onGmail={() => setGmail(true)} />}
          {gmail && d && <Gmail on={d.mailOn} user={d.mailUser} onSaved={load} onClose={() => setGmail(false)} />}
          {err && <p className="hqc-warn">{err}</p>}
        </div>
        <div className="hqc-rows" onScroll={(e) => void more(e.currentTarget)}>
          {rows.map((c) => (
            <button key={c.id} className={`hqc-row${open === c.id ? " on" : ""}${c.unread && open !== c.id ? " new" : ""}`} onClick={() => pick(c.id)}>
              <span className="hqc-av" aria-hidden>{[...c.first][0]}{[...c.last][0]}{c.online && <i />}</span>
              <span className="hqc-tx">
                <b>{c.first} {c.last}</b>
                <small>{c.email}</small>
                <span>{c.last_who === "o" ? "You: " : ""}{c.preview}</span>
              </span>
              <span className="hqc-r"><time>{when(c.last_at)}</time>{c.unread > 0 && open !== c.id && <em aria-label={`${c.unread} unread`}>{c.unread}</em>}</span>
            </button>
          ))}
          {d && !rows.length && <p className="hqc-none">{ask ? "Nobody matches." : unread ? "Nothing unread." : "No chats yet. They show up here when someone writes to you."}</p>}
        </div>
      </section>
      {open ? <Talk key={open} id={open} onBack={() => pick(null)} onChange={load} /> : <section className="hqc-talk empty"><p>Pick someone to read and reply.</p></section>}
    </div>
  );
}

function Talk({ id, onBack, onChange }: { id: string; onBack: () => void; onChange: () => void }) {
  const call = useMemo(() => caller("/api/admin/chat", { chat: id }), [id]);
  const { t, err, older, more, refresh } = useThread(call, onBack);
  const [sure, setSure] = useState(false);
  const remove = () => (sure ? void call("delete").then(() => (onBack(), onChange()), () => setSure(false)) : setSure(true));
  return (
    <section className="hqc-talk" aria-label={t ? `${t.first} ${t.last}` : "Chat"}>
      <header>
        <button className="ch-ic hqc-back" onClick={onBack} aria-label="Back to everyone"><LuArrowLeft /></button>
        {t && (
          <div className="ch-who">
            <b>{t.first} {t.last}</b>
            <span className={t.online ? "on" : ""}><i aria-hidden /><a href={`mailto:${t.email}`}>{t.email}</a> · {t.online ? "here now" : t.seen ? `seen ${when(t.seen)}` : "away"} · files {formatBytes(t.bytes)} of 500 MB</span>
          </div>
        )}
        <button className={`ch-ic${sure ? " sure" : ""}`} onClick={remove} onBlur={() => setSure(false)} aria-label={sure ? "Delete for good" : "Delete this chat"} title="Delete this chat and its files">{sure ? "Delete for good" : <LuTrash2 />}</button>
      </header>
      {t ? <Messages me="o" t={t} older={older} onMore={more} fileUrl={(f, save) => `/api/admin/chat/file?c=${id}&f=${f}${save ? "&save" : ""}`} /> : <p className="ch-wait">{err || "Opening…"}</p>}
      {t && err && <p className="ch-err bar" role="status">{err}</p>}
      {t && <Composer autoFocus placeholder={`Reply to ${t.first}`} room={CHAT_BYTES - t.bytes} onSend={sender(call, () => (refresh(), onChange()))} />}
    </section>
  );
}

function Alerts({ notify, sent, onSaved, onGmail }: { notify: string; sent: number; onSaved: () => void; onGmail: () => void }) {
  const [v, setV] = useState(notify), [msg, setMsg] = useState("");
  return (
    <form className="hqc-alerts" onSubmit={(e) => (e.preventDefault(), void api("notify", { to: v }).then(() => (setMsg("Saved"), onSaved()), (x: ChatError) => setMsg(x.message)))}>
      <label htmlFor="hqc-to">Email me about new messages at</label>
      <input id="hqc-to" className="hq-input" value={v} onChange={(e) => (setV(e.target.value), setMsg(""))} placeholder="one@mail.com, two@mail.com" />
      <button className="pill solid">Save</button>
      <small role="status">{msg || `${sent} of 200 chat emails sent today`} · <button type="button" onClick={onGmail}>Gmail</button></small>
    </form>
  );
}

/** the window for the Gmail app password: checked with Gmail right away, then a test email */
function Gmail({ on, user, onSaved, onClose }: { on: boolean; user: string; onSaved: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState("");
  useEffect(() => {
    box.current?.showModal();
    document.getElementById("hqc-pw")?.focus();
  }, []);
  const save = async (pass: string) => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      const { sent } = await api<{ sent: string | null }>("gmail", { pass });
      setV("");
      setDone(!pass ? "Gmail is disconnected. No chat emails go out." : sent ? `Connected. I just sent a test email to ${sent}.` : "Connected, but no test email went out. Check your alert address under the bell.");
      onSaved();
    } catch (x) {
      setErr(x instanceof ChatError ? x.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };
  return (
    <dialog ref={box} className="hqc-gmail" onClose={onClose} aria-labelledby="hqc-gm">
      <header><h2 id="hqc-gm">Connect Gmail</h2><button className="ch-ic" onClick={() => box.current?.close()} aria-label="Close"><LuX /></button></header>
      {done ? (
        <>
          <p className="ok" role="status"><LuCheck aria-hidden />{done}</p>
          <button className="ch-cta" onClick={() => box.current?.close()}>Done</button>
        </>
      ) : (
        <form onSubmit={(e) => (e.preventDefault(), void save(v))}>
          <ol>
            <li>Log in to Google as <b>{user}</b>, with 2-Step Verification on.</li>
            <li>Make a password at <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">myaccount.google.com/apppasswords</a>.</li>
            <li>Paste its 16 letters here.</li>
          </ol>
          <label htmlFor="hqc-pw">App password</label>
          <input id="hqc-pw" className="hq-input" type="password" autoComplete="off" value={v} onChange={(e) => (setV(e.target.value), setErr(""))} placeholder="16 letters" readOnly={busy} aria-invalid={!!err} />
          {err && <p className="ch-err" role="alert">{err}</p>}
          <button className="ch-cta" disabled={busy || !v.trim()}>{busy ? "Checking with Gmail…" : "Connect"}</button>
          <small>{on ? <>Connected now. A new password replaces the old one. <button type="button" disabled={busy} onClick={() => void save("")}>Disconnect</button></> : "It is stored encrypted and never shown again."}</small>
        </form>
      )}
    </dialog>
  );
}
