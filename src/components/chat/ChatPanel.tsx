"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { LuArrowLeft, LuCheck, LuLink, LuX } from "react-icons/lu";
import { useSession } from "@/lib/auth";
import { caller, ChatError, deliver, savedChat, saveChat, setChatUnread } from "@/lib/chat";
import { CHAT_BYTES, chatEmail, chatName } from "@/lib/chat-shared";
import { useDialog } from "@/lib/dialog";
import Hooded from "./Hooded";
import { Composer, Messages, sender, useThread } from "./Thread";

const ASK = ["How does this app work?", "I need help with a file", "I have an idea for you", "I just want to talk"];
const start = caller("/api/chat");

/** "Chat with me": the visitor's panel. With `link` it is the page behind an emailed private link instead. */
export default function ChatPanel({ onClose, link }: { onClose?: () => void; link?: string }) {
  const [token, setToken] = useState<string | null>(() => link ?? savedChat());
  const [mailed, setMailed] = useState<boolean | null>(null); // just started: was the link emailed too?
  const [gone, setGone] = useState(false);
  const call = useMemo(() => (token ? caller("/api/chat", { token }) : null), [token]);
  const { t, err, older, more, refresh } = useThread(call, () => {
    if (savedChat() === token) saveChat(null);
    setToken(null);
    setGone(true);
  });
  // opening the emailed link makes this browser continue that chat from the nav button too
  useEffect(() => {
    if (link && t) saveChat(link);
  }, [link, t]);
  useEffect(() => setChatUnread(0), [t]);

  const [online, setOnline] = useState(false);
  useEffect(() => {
    if (!token) start<{ online: boolean }>("online").then((r) => setOnline(r.online), () => {});
  }, [token]);
  const here = t ? t.online : online;

  // the first message waits here while the name and email are filled in
  const [first, setFirst] = useState<{ text: string; files: File[] } | null>(null);
  const [draft, setDraft] = useState<{ text: string; n: number }>();
  const begin = async (who: { first: string; last: string; email: string }, progress: (n: number) => void) => {
    const { token: tk } = await start<{ token: string }>("open", who);
    const made = caller("/api/chat", { token: tk });
    // files are up and the message is in before this browser switches to the new chat
    const r = await deliver(made, first!.text, first!.files, progress);
    saveChat(tk);
    setMailed(!!r.mailed);
    setFirst(null);
    setToken(tk);
  };

  const box = useRef<HTMLDivElement>(null);
  const body = (
    <>
      <header className="ch-head">
        {first ? <button className="ch-ic" onClick={() => setFirst(null)} aria-label="Back to my message"><LuArrowLeft /></button> : <span className="ch-face"><Hooded size={40} /></span>}
        <div className="ch-who">
          <b>Chat with me</b>
          <span className={here ? "on" : ""}><i aria-hidden />{here ? "Online now" : "Away, I reply by email too"}</span>
        </div>
        {token && <CopyLink token={token} />}
        {onClose ? <button className="ch-ic" onClick={onClose} aria-label="Close chat"><LuX /></button> : <Link className="ch-ic" href="/" aria-label="Go to Orbi Transfer"><LuX /></Link>}
      </header>

      {first ? (
        <Details files={first.files.length} onBegin={begin} />
      ) : token ? (
        t ? (
          <>
            <Messages me="v" t={t} older={older} onMore={more} fileUrl={(id, save) => `/api/chat/file?t=${token}&f=${id}${save ? "&save" : ""}`}>
              {mailed !== null && (
                <div className="ch-kept">
                  <b>Thank you, {t.first}. I got it.</b>
                  <p>{mailed ? <>Your private link to this chat is in your inbox at <b>{t.email}</b>. My replies go there too.</> : <>Keep your private link to this chat, so you can come back to it from any device.</>}</p>
                  <CopyLink token={token} wide />
                </div>
              )}
            </Messages>
            {err && <p className="ch-err bar" role="status">{err}</p>}
            <Composer key={token} autoFocus placeholder="Write a message" room={CHAT_BYTES - t.bytes} onSend={sender(call!, refresh)} />
          </>
        ) : (
          <p className="ch-wait" role="status">{err || "Opening your chat…"}</p>
        )
      ) : (
        <>
          <div className="ch-intro">
            <Hooded size={210} />
            <h2>Hi, I built this app.</h2>
            <p>I&apos;m a real human, not a bot, and I have time for you. When I&apos;m online I answer within seconds.</p>
            {gone && <p className="ch-err" role="status">That chat was removed. You can start a new one here.</p>}
            <div className="ch-ask">
              {ASK.map((q) => <button key={q} type="button" onClick={() => setDraft({ text: q, n: Date.now() })}>{q}</button>)}
            </div>
          </div>
          <Composer autoFocus draft={draft} placeholder="Ask me anything" onSend={async (text, files) => (setFirst({ text, files }), false)} />
        </>
      )}
    </>
  );
  return onClose ? <Modal box={box} onClose={onClose}>{body}</Modal> : <main className="ch-panel page">{body}</main>;
}

function Modal({ box, onClose, children }: { box: React.RefObject<HTMLDivElement | null>; onClose: () => void; children: React.ReactNode }) {
  useDialog(box, onClose);
  return (
    <>
      <div className="ch-scrim" onClick={onClose} />
      <div ref={box} tabIndex={-1} className="ch-panel" role="dialog" aria-modal="true" aria-label="Chat with the developer">{children}</div>
    </>
  );
}

function CopyLink({ token, wide }: { token: string; wide?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    const url = `${location.origin}/chat/${token}`;
    await navigator.clipboard.writeText(url).catch(() => window.prompt("Your private chat link", url));
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <button type="button" className={wide ? "ch-cta" : "ch-ic"} onClick={copy} aria-label={wide ? undefined : "Copy my private chat link"} title="Copy my private chat link">
      {done ? <LuCheck aria-hidden /> : <LuLink aria-hidden />}{wide && (done ? "Copied" : "Copy my link")}
    </button>
  );
}

/** before the first message goes: who is writing, so the reply finds them */
function Details({ files, onBegin }: { files: number; onBegin: (w: { first: string; last: string; email: string }, progress: (n: number) => void) => Promise<void> }) {
  const session = useSession();
  const [f, setF] = useState({ first: "", last: "", email: "" });
  const [bad, setBad] = useState<Partial<typeof f>>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [share, setShare] = useState(0);
  useEffect(() => {
    if (!session?.user) return;
    const m = session.user.user_metadata as { name?: string; full_name?: string };
    const [a = "", ...b] = (m.name ?? m.full_name ?? "").split(" ");
    setF((p) => ({ first: p.first || a, last: p.last || b.join(" "), email: p.email || (session.user.email ?? "") }));
  }, [session]);
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const no = {
      ...(!chatName(f.first) && { first: f.first.trim() ? "Letters only" : "Your first name" }),
      ...(!chatName(f.last) && { last: f.last.trim() ? "Letters only" : "Your last name" }),
      ...(!chatEmail(f.email) && { email: f.email.trim() ? "This email doesn't look right" : "Your email" }),
    };
    setBad(no);
    setErr("");
    const miss = Object.keys(no)[0];
    if (miss) return document.getElementById(`ch-${miss}`)?.focus();
    setBusy(true);
    try {
      await onBegin(f, setShare);
    } catch (x) {
      setErr(x instanceof ChatError ? x.message : "That didn't send. Try again.");
      setBusy(false);
    }
  };
  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className={bad[k] ? "bad" : ""}>
      <span>{label}</span>
      <input id={`ch-${k}`} value={f[k]} onChange={(e) => (setF({ ...f, [k]: e.target.value }), setBad({ ...bad, [k]: undefined }))} aria-invalid={!!bad[k]} aria-describedby={bad[k] ? `ch-${k}-e` : undefined} readOnly={busy} {...props} />
      {bad[k] && <small id={`ch-${k}-e`}>{bad[k]}</small>}
    </label>
  );
  return (
    <form className="ch-form" onSubmit={go} noValidate>
      <h2>Where can I reach you?</h2>
      <p>{session ? "I'll email you when I reply, with a private link back to this chat." : "You're not logged in, so this chat could get lost. Leave your email: I'll send you a private link to it, and tell you when I reply."}</p>
      <div className="ch-two">
        {field("first", "First name", { autoComplete: "given-name", maxLength: 40, autoFocus: true })}
        {field("last", "Last name", { autoComplete: "family-name", maxLength: 40 })}
      </div>
      {field("email", "Email", { type: "email", autoComplete: "email", inputMode: "email", maxLength: 254 })}
      {err && <p className="ch-err" role="alert">{err}</p>}
      {busy && files > 0 && <div className="ch-bar" role="progressbar" aria-label="Uploading" aria-valuenow={Math.round(share * 100)}><i style={{ scale: `${share} 1` }} /></div>}
      <button className="ch-cta" disabled={busy}>{busy ? (files && share < 1 ? `Uploading ${Math.round(share * 100)}%` : "Sending…") : "Send my message"}</button>
      <small className="ch-fine">Only I read this chat. <Link href="/privacy" target="_blank">Privacy</Link></small>
    </form>
  );
}
