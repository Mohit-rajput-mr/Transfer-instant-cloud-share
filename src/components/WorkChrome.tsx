"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LuTimer, LuCircleHelp, LuFile, LuX, LuFolderUp, LuGlobe, LuListChecks, LuLock, LuMapPin, LuMenu, LuMessageSquareText, LuMoon, LuOrbit, LuRocket, LuShare2, LuStickyNote, LuSun, LuType, LuUpload, LuUser, LuWifi } from "react-icons/lu";
import { BsIncognito } from "react-icons/bs";
import type { Kind } from "@/lib/skin-list";
import { useTheme } from "@/lib/theme";
import KindFilter from "./KindFilter";
import AccountChip from "./AccountChip";
import ChatButton from "./chat/ChatButton";
import { switchView } from "@/lib/view";
import { SCOPE_HINT, SCOPE_NAME, type Scope } from "@/lib/scope";

// The /work chrome: an editor-style top bar, a slim icon rail and a canvas action bar (phones: a bottom tab bar).
// Everything here only calls into Void's own handlers, so /work does exactly what the main page does.


export function WorkMark() {
  return <span className="w-mark" aria-hidden />;
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [t, set] = useTheme();
  const light = t === "light";
  return (
    <button className={`w-icon ${className}`} onClick={() => set(light ? "dark" : "light")} aria-label={light ? "Switch to dark mode" : "Switch to light mode"} title={light ? "Dark mode" : "Light mode"}>
      {light ? <LuMoon /> : <LuSun />}
    </button>
  );
}

/** "Closes in 3:59:12 · Keep it": a workspace opened without an account lasts 4 hours (owner 2026-12-08) */
function WorkClock(c: { ends: number; canKeep: boolean; signedIn: boolean; onKeep: () => void; busy?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, c.ends - now);
  const h = Math.floor(left / 3600_000), m = Math.floor((left % 3600_000) / 60_000), s = Math.floor((left % 60_000) / 1000);
  const clock = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  const tip = c.canKeep
    ? c.signedIn ? "Keep this workspace on your account: it never closes and everything in it stays" : "Log in to keep this workspace: it never closes and everything in it stays"
    : "Opened without an account: it closes when the timer ends, with everything in it";
  return (
    <span className={`w-clock${left < 15 * 60_000 ? " late" : ""}`} role="timer" title={tip}>
      <LuTimer aria-hidden />
      <span>Closes in <b>{clock}</b></span>
      {c.canKeep &&
        (c.signedIn ? (
          <button type="button" className="w-keep" onClick={c.onKeep} disabled={c.busy}>{c.busy ? "Keeping…" : "Keep it"}</button>
        ) : (
          <a className="w-keep" href={`/login?why=workspace&next=${encodeURIComponent("/work")}`}>Log in to keep it</a>
        ))}
    </span>
  );
}

export function WorkBar(p: {
  space: string | null;
  /** inside a named space: its look is fixed by its host, so no switch (owner 2026-12-08) */
  lockLook?: boolean;
  /** a workspace without an account: when it closes, and Keep (the creator only) */
  clock?: { ends: number; canKeep: boolean; signedIn: boolean; onKeep: () => void; busy?: boolean } | null;
  isPrivate: boolean;
  online: number;
  scope: Scope;
  onScope: (s: Scope) => void;
  areaCount: number;
  nearbyCount: number;
  mineCount: number;
  kind: Kind;
  onKind: (k: Kind) => void;
  pin: ReactNode;
  /** anonymous here (lib/anon.ts): the tag says so and Nearby goes (it is the network you're on) */
  anon: boolean;
  /** the "Stay anonymous" mask, just before the pin (null while it's on: the pin's place holds the badge) */
  anonChip: ReactNode;
  /** the switch is on: one tap leaves anonymous mode */
  onAnonExit?: () => void;
  onLogo: () => void;
  onSpaces: () => void;
  onShare: () => void;
  onMenu: () => void;
}) {
  return (
    <header className="w-bar">
      <div className="w-left">
        <button className="w-logo" onClick={p.onLogo} aria-label="Orbi Transfer for work"><WorkMark /></button>
        <button className="w-title" onClick={p.onSpaces} title={p.space ? "Change space" : "Open spaces"}>
          <span className="w-crumb">Orbi Work</span>
          <span className="w-sep">/</span>
          <b className="ellip">{p.space ?? "Public workspace"}</b>
        </button>
        {p.anon ? (
          <>
            <span className="w-tag anon"><BsIncognito aria-hidden />anonymous</span>
            {p.onAnonExit && <button className="w-btn w-anon-exit" onClick={p.onAnonExit} title="Turn off Anonymous">Exit anonymous</button>}
          </>
        ) : (
          <span className={`w-tag${p.isPrivate ? " lock" : ""}`}>
            {p.space ? (p.isPrivate ? <><LuLock aria-hidden />private</> : "space") : <><LuGlobe aria-hidden />worldwide</>}
          </span>
        )}
        {p.clock && <WorkClock {...p.clock} />}
        {/* back to the orbit look, in the page (no reload: uploads and the live connection keep going) */}
        {!p.lockLook && <button className="w-classic-btn" onClick={() => switchView("/")} title="Switch to the Classic orbit view"><LuOrbit aria-hidden /><span>Switch to Classic</span></button>}
      </div>

      <div className="w-tabs" role="tablist" aria-label="Show">
        <button role="tab" aria-selected={p.scope === "all"} className={p.scope === "all" ? "on" : ""} onClick={() => p.onScope("all")} title={SCOPE_HINT.all}><LuGlobe aria-hidden /><span>{p.space ? "All" : SCOPE_NAME.all}</span></button>
        {!p.space && !p.anon && (
          <>
            <button role="tab" aria-selected={p.scope === "area"} className={p.scope === "area" ? "on" : ""} onClick={() => p.onScope("area")} title={SCOPE_HINT.area}>
              <LuMapPin aria-hidden /><span>{SCOPE_NAME.area}</span>{p.areaCount ? <em>{p.areaCount}</em> : null}
            </button>
            <button role="tab" aria-selected={p.scope === "near"} className={p.scope === "near" ? "on" : ""} onClick={() => p.onScope("near")} title={SCOPE_HINT.near}>
              <LuWifi aria-hidden /><span>{SCOPE_NAME.near}</span>{p.nearbyCount ? <em>{p.nearbyCount}</em> : null}
            </button>
          </>
        )}
        <button role="tab" aria-selected={p.scope === "mine"} disabled={!p.mineCount} className={p.scope === "mine" ? "on" : ""} onClick={() => p.onScope(p.scope === "mine" ? "all" : "mine")}>
          <LuUser aria-hidden /><span>Mine</span>{p.mineCount ? <em>{p.mineCount}</em> : null}
        </button>
      </div>

      <div className="w-right">
        <KindFilter kind={p.kind} onKind={p.onKind} className="w-filter" />
        <span className="w-live" title={`${p.online} ${p.online > 1 ? "devices" : "device"} online${p.space ? " in this space" : " worldwide"}`}>
          <i />{p.online}<span> online</span>
        </span>
        {p.anonChip}
        {p.pin}
        <ThemeToggle className="w-hide-s" />
        <button className="w-btn w-share" onClick={p.onShare} aria-label="Share this workspace" title="Share this workspace"><LuShare2 aria-hidden /><span>Share</span></button>
        <ChatButton className="w-btn w-chat" label="Chat with the developer"><span>Chat</span></ChatButton>
        <Link href="/upgrade" className="w-btn w-upg"><LuRocket aria-hidden /><span>Upgrade</span></Link>
        <AccountChip className="w-btn w-acc w-hide-s">{(label) => (<><LuUser aria-hidden /><span>{label}</span></>)}</AccountChip>
        <button className="w-icon w-only-s" onClick={p.onMenu} aria-label="Menu"><LuMenu /></button>
      </div>
    </header>
  );
}

export function WorkRail(p: { lockLook?: boolean; inSpace: boolean; onHome: () => void; onSpaces: () => void; onTasks: () => void; taskCount: number; onBoard: () => void; noteCount: number }) {
  return (
    <nav className="w-rail" aria-label="Workspace">
      <div className="w-rail-top">
        <button className={!p.inSpace ? "on" : ""} onClick={p.onHome} title="Public workspace" aria-label="Public workspace"><LuGlobe /></button>
        <button className={p.inSpace ? "on" : ""} onClick={p.onSpaces} title="Spaces" aria-label="Spaces"><LuOrbit /></button>
        <button onClick={p.onTasks} title="Tasks" aria-label={`Tasks, ${p.taskCount} open`}><LuListChecks />{p.taskCount ? <em>{p.taskCount}</em> : null}</button>
        <button onClick={p.onBoard} title="Notes board" aria-label={`Notes board, ${p.noteCount}`}><LuMessageSquareText />{p.noteCount ? <em>{p.noteCount}</em> : null}</button>
      </div>
      <div className="w-rail-bot">
        <ThemeToggle />
        <Link href="/about" title="About" aria-label="About"><LuCircleHelp /></Link>
        {/* in place (lib/view.ts), never a <Link>: a failed fetch on a choked line would turn it into a full reload */}
        {!p.lockLook && <button className="w-classic" onClick={() => switchView("/")} title="Classic Orbit view" aria-label="Classic Orbit view"><LuOrbit /></button>}
      </div>
    </nav>
  );
}

export function WorkDock(p: { onFiles: () => void; onFolder: () => void; onText: () => void; onNote: () => void; onTasks: () => void; onSpaces: () => void }) {
  // one Upload button; File, Folder and Text fan out of it as glass buttons
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", esc);
    return () => (window.removeEventListener("pointerdown", down, true), window.removeEventListener("keydown", esc));
  }, [open]);
  const go = (f: () => void) => () => (setOpen(false), f());
  return (
    <div className={`w-dock${open ? " open" : ""}`} role="toolbar" aria-label="Add to the canvas" ref={box}>
      <button className="w-ghost w-only-s" onClick={p.onNote}><LuStickyNote aria-hidden /><span>Note</span></button>
      <button className="w-ghost w-only-s" onClick={p.onTasks}><LuListChecks aria-hidden /><span>Tasks</span></button>
      <div className="w-up-wrap">
        <div className="w-fan" aria-hidden={!open}>
          <button style={{ "--i": 0 } as CSSProperties} tabIndex={open ? 0 : -1} onClick={go(p.onFiles)}><LuFile aria-hidden /><b>Files</b><small>photos · videos · docs</small></button>
          <button style={{ "--i": 1 } as CSSProperties} tabIndex={open ? 0 : -1} onClick={go(p.onFolder)}><LuFolderUp aria-hidden /><b>Folder</b><small>structure intact</small></button>
          <button style={{ "--i": 2 } as CSSProperties} tabIndex={open ? 0 : -1} onClick={go(p.onText)}><LuType aria-hidden /><b>Text or link</b><small>opens instantly</small></button>
        </div>
        <button className="w-primary w-up" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "Close" : "Upload"}>
          <LuUpload className="i-up" aria-hidden /><LuX className="i-x" aria-hidden /><span>Upload</span>
        </button>
      </div>
      <button className="w-ghost w-only-s" onClick={p.onSpaces}><LuOrbit aria-hidden /><span>Spaces</span></button>
    </div>
  );
}

