"use client";
import { switchView } from "@/lib/view";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useDialog } from "@/lib/dialog";
import Link from "next/link";
import AccountChip from "./AccountChip";
import { openChat } from "@/lib/chat";
import { HoodIcon } from "./chat/Hooded";
import { LuArchive, LuArrowUp, LuBriefcase, LuChevronRight, LuCircleHelp, LuFileText, LuGlobe, LuImage, LuInfo, LuMapPin, LuLayoutGrid, LuLink, LuListChecks, LuMessageSquareText, LuMoon, LuMusic, LuOrbit, LuPalette, LuRocket, LuShieldCheck, LuSun, LuTimer, LuUser, LuUserX, LuVideo, LuWifi, LuX } from "react-icons/lu";
import { BsIncognito } from "react-icons/bs";
import { KINDS, type Kind } from "@/lib/skin-list";
import { useTheme } from "@/lib/theme";

const ICON = { all: LuLayoutGrid, photo: LuImage, video: LuVideo, doc: LuFileText, audio: LuMusic, archive: LuArchive } as const;
import { SCOPE_NAME, type Scope } from "@/lib/scope";

/** Phones: a sidebar that slides in from the right, holding everything that doesn't fit the slim top bar. */
export default function MobileMenu(props: {
  space: string | null;
  /** inside a named space: its look (Classic or Workspace) is fixed, so no switch */
  lockLook?: boolean;
  kind: Kind;
  onKind: (k: Kind) => void;
  onSend: () => void;
  onSpaces: () => void;
  onStyle: () => void;
  onHow: () => void;
  onTasks: () => void;
  taskCount: number;
  onClose: () => void;
  /** what to show (Nearby only in the public void, Mine once you have something up) */
  scope?: { value: Scope; set: (s: Scope) => void; area: number | null; near: number | null; mine: number };
  onBoard?: () => void;
  /** /work: theme switch instead of styles, and the way back to the classic look */
  work?: { onBoard: () => void };
  /** "Stay anonymous" (lib/anon.ts): on = the switch, now = anonymous here (the switch or an anonymous space) */
  anon?: { on: boolean; now: boolean; inSpace: boolean; toggle: (v: boolean) => void; card: () => void };
}) {
  const [theme, setTheme] = useTheme();
  const [out, setOut] = useState(false);
  const { onClose } = props;
  const close = useCallback(() => {
    setOut(true);
    setTimeout(onClose, 220);
  }, [onClose]);
  useEffect(() => {
    document.documentElement.classList.add("card-open");
    return () => document.documentElement.classList.remove("card-open");
  }, []);
  // focus in, Tab kept inside, Escape (top card only), focus back to the ☰ button (lib/dialog.ts)
  const box = useRef<HTMLElement>(null);
  useDialog(box, close);
  const go = (f: () => void) => () => {
    close();
    setTimeout(f, 240);
  };
  const row = (icon: ReactNode, label: string, sub: string | null, onClick: () => void, cls = "") => (
    <button className={`sd-row lg-press ${cls}`} onClick={onClick}>
      <span className="sd-ic">{icon}</span>
      <span className="sd-txt"><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <LuChevronRight className="sd-go" aria-hidden />
    </button>
  );
  const board = props.work?.onBoard ?? props.onBoard;
  const s = props.scope;
  const a = props.anon;
  return (
    <>
      <div className={`scrim sd-scrim${out ? " out" : ""}`} onClick={close} />
      <aside ref={box} tabIndex={-1} className={`side-menu${out ? " out" : ""}`} role="dialog" aria-modal="true" aria-label="Menu">
        <div className="sd-head">
          <span className="sd-where"><i aria-hidden />{props.space ? `In ${props.space}` : a?.now ? "Anonymous · public void" : props.work ? "Public workspace" : "You're in the public void"}</span>
          <button className="sd-x" onClick={close} aria-label="Close menu"><LuX /></button>
        </div>
        <div className="sd-body">
          <button className="sd-send lg-press" onClick={go(props.onSend)}><LuArrowUp aria-hidden /><span><b>Send</b><small>files · folders · links</small></span></button>

          {a && (
            <div className="sd-list">
              {/* a switch, not a link: it flips here and the menu stays (the first time, the explainer takes its place) */}
              <button className="sd-row lg-press sd-anon" role="switch" aria-checked={a.on} onClick={() => a.toggle(!a.on)}>
                <span className="sd-ic"><BsIncognito /></span>
                <span className="sd-txt"><b>Stay anonymous</b><small>{a.on ? "On · no location · cloud only" : "no location · no name · cloud only"}</small></span>
                <span className="sd-switch" aria-hidden><i /></span>
              </button>
              {a.now && (a.inSpace
                ? row(<LuLink />, "Your space code", "share it with your passcode", go(a.card))
                : row(<LuLink />, "Anonymous space", "create one · find one by code", go(a.card)))}
            </div>
          )}

          <div className="sd-list">
            {row(<LuOrbit />, props.space ?? "Spaces", props.space ? "your space · switch or leave" : "private rooms · search · create", go(props.onSpaces))}
            {row(<LuListChecks />, "Tasks", props.taskCount ? `${props.taskCount} open` : "assign · wire files", go(props.onTasks))}
            {board && row(<LuMessageSquareText />, "Notes board", "every note on one board", go(board))}
            {props.work
              ? row(theme === "light" ? <LuMoon /> : <LuSun />, theme === "light" ? "Dark mode" : "Light mode", "switch the theme", () => setTheme(theme === "light" ? "dark" : "light"))
              : row(<LuPalette />, "Style", "how files look", go(props.onStyle))}
          </div>

          <div className="sd-list">
            <AccountChip className="sd-row lg-press">
              {(label, signedIn) => (
                <>
                  <span className="sd-ic"><LuUser /></span>
                  <span className="sd-txt"><b>{signedIn ? label : "Log in or sign up"}</b><small>{signedIn ? "your account · synced on every device" : "your files, notes, tasks and spaces on every device"}</small></span>
                  <LuChevronRight className="sd-go" aria-hidden />
                </>
              )}
            </AccountChip>
            <Link className="sd-row lg-press" href="/chat" onClick={(e) => (openChat(e), close())}>
              <span className="sd-ic"><HoodIcon /></span>
              <span className="sd-txt"><b>Chat with me</b><small>I built this Sh**t · a real human</small></span>
              <LuChevronRight className="sd-go" aria-hidden />
            </Link>
            <Link className="sd-row sd-up lg-press" href="/upgrade" onClick={close}>
              <span className="sd-ic"><LuRocket /></span>
              <span className="sd-txt"><b>Upgrade</b><small>Pro and Business plans</small></span>
              <LuChevronRight className="sd-go" aria-hidden />
            </Link>
            {/* in place (lib/view.ts), no reload: the menu closes and the look flips under it */}
            {!props.lockLook && (props.work
              ? row(<LuOrbit />, "Switch to Classic", "the orbit look", () => (close(), switchView("/")))
              : row(<LuBriefcase />, "Switch to Work", "the calm editor look", () => (close(), switchView("/work"))))}
            {!props.work && row(<LuCircleHelp />, "How it works", "drop · lock · beam · burn", go(props.onHow))}
            <Link className="sd-row lg-press" href="/about" onClick={close}>
              <span className="sd-ic"><LuInfo /></span>
              <span className="sd-txt"><b>About · Contact</b></span>
              <LuChevronRight className="sd-go" aria-hidden />
            </Link>
          </div>

          {s && (
            <>
              <span className="sd-sec">Show</span>
              <div className="sd-seg" role="radiogroup" aria-label="Show">
                <button role="radio" aria-checked={s.value === "all"} className={s.value === "all" ? "on" : ""} onClick={() => s.set("all")}><LuGlobe aria-hidden />{SCOPE_NAME.all}</button>
                {s.area !== null && <button role="radio" aria-checked={s.value === "area"} className={s.value === "area" ? "on" : ""} onClick={() => s.set("area")}><LuMapPin aria-hidden />{SCOPE_NAME.area}{s.area ? ` ${s.area}` : ""}</button>}
                {s.near !== null && <button role="radio" aria-checked={s.value === "near"} className={s.value === "near" ? "on" : ""} onClick={() => s.set("near")}><LuWifi aria-hidden />{SCOPE_NAME.near}{s.near ? ` ${s.near}` : ""}</button>}
                {s.mine > 0 && <button role="radio" aria-checked={s.value === "mine"} className={s.value === "mine" ? "on" : ""} onClick={() => s.set("mine")}><LuUser aria-hidden />{SCOPE_NAME.mine} {s.mine}</button>}
              </div>
            </>
          )}
          <span className="sd-sec">File type</span>
          <div className="sd-kinds" role="radiogroup" aria-label="File type">
            {KINDS.map((k) => {
              const I = ICON[k.id];
              return <button key={k.id} role="radio" aria-checked={props.kind === k.id} className={props.kind === k.id ? "on" : ""} onClick={() => props.onKind(k.id)}><I aria-hidden />{k.name}</button>;
            })}
          </div>
          <div className="sd-facts">
            {a?.now && <button className="sd-fact-btn" onClick={a.card}><BsIncognito aria-hidden />Anonymous</button>}
            <span><LuUserX aria-hidden />No login</span>
            <span><LuShieldCheck aria-hidden />Encrypted</span>
            <span><LuTimer aria-hidden />Burns in 5–30 min</span>
          </div>
        </div>
      </aside>
    </>
  );
}
