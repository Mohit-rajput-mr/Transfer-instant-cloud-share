"use client";

import { useEffect, useState } from "react";

/* ---------- Revolut R wordmark + mark ---------- */
function RMark({ size = 28, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill={color} aria-hidden>
      <path d="M11 5h16.2C34.9 5 40 10.2 40 17.6c0 5.6-3.1 10.1-8.1 12L41 43h-9.8l-8.1-12H19.6v12H11V5Zm8.6 7.6v10.8h7c3.3 0 5.4-2.1 5.4-5.4s-2.1-5.4-5.4-5.4h-7Z" />
    </svg>
  );
}
function RWord({ color = "#fff" }: { color?: string }) {
  return (
    <svg viewBox="0 0 320 70" fill={color} aria-label="Revolut">
      <path d="M0 4h26c13 0 22 8.7 22 21 0 9.3-5.2 16.8-13.4 19.9L50 66H33.6L21.4 48H14.4v18H0V4Zm14.4 12.6v19.3H24.8c5.8 0 9.4-3.7 9.4-9.6 0-6-3.6-9.7-9.4-9.7H14.4Z" />
      <text x="56" y="56" fontFamily="var(--font-display),Archivo,sans-serif" fontWeight="800" fontSize="58" letterSpacing="-1">evolut</text>
    </svg>
  );
}

/* ---------- icons ---------- */
const I = {
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" strokeLinecap="round" /></svg>,
  chart: <svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="12" width="4" height="8" rx="1" /><rect x="10" y="7" width="4" height="13" rx="1" /><rect x="17" y="3" width="4" height="17" rx="1" /></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M2.5 9.5h19" /></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  move: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h11l-3-3M20 17H9l3 3" /></svg>,
  bank: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M4 10h16M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18M12 3 4 7h16Z" /></svg>,
  more: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>,
  warn: <svg viewBox="0 0 24 24" fill="#ffb300"><path d="M12 2 1 21h22L12 2Zm0 6c.7 0 1.2.6 1.1 1.3l-.4 5.4a.7.7 0 0 1-1.4 0l-.4-5.4A1.2 1.2 0 0 1 12 8Zm0 10.5a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Z" /></svg>,
  back: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>,
  arrowIn: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l7 7 7-7M12 19V5" /></svg>,
  // nav
  home: <RMark size={24} />,
  invest: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18V9m5 9V5m5 13v-6m5 6V7" /></svg>,
  pay: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg>,
  crypto: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm2.4 8.3c1 .3 1.7 1 1.7 2.1 0 1.3-1 2.2-2.6 2.4v1.4h-1.2v-1.3h-.9v1.3H10v-1.3H8v-1.3h.7c.3 0 .4-.1.4-.4V9.8c0-.3-.1-.4-.4-.4H8V8.1h2v-1.3h1.2v1.3h.9V6.8h1.2v1.4c1.4.2 2.3 1 2.3 2.1Zm-3.9-.9v1.9h1.3c.7 0 1.1-.4 1.1-1s-.4-.9-1.1-.9h-1.3Zm0 3.1v2h1.5c.8 0 1.2-.4 1.2-1s-.4-1-1.2-1h-1.5Z" /></svg>,
  rev: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 2 20.5 7v10L12 22 3.5 17V7L12 2Z" /><path d="m12 8 1.1 2.4 2.6.3-1.9 1.8.5 2.6L12 13.9 9.6 15.1l.5-2.6-1.9-1.8 2.6-.3L12 8Z" fill="currentColor" stroke="none" /></svg>,
  dl: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" /></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13l-4-4M14 16l4-4" /></svg>,
  req: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H6l4-4M10 16l-4-4" /></svg>,
  cal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3.5" y="5" width="17" height="16" rx="3" /><path d="M3.5 9.5h17M8 3v4M16 3v4" strokeLinecap="round" /></svg>,
  mail: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7 8-5H4l8 5Z" /></svg>,
  chat: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2Z" /></svg>,
  person: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0Z" /></svg>,
  shield: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" /></svg>,
  doc: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h8l4 4v16H6V2Zm8 1.5V7h3.5L14 3.5Z" /></svg>,
  faq: <svg viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="12" r="10" fill="#fff" /><path d="M12 7a2.6 2.6 0 0 0-2.6 2.6h1.6A1 1 0 1 1 12 10.6c-.7.3-1 .9-1 1.7v.5h1.5v-.4c0-.4.2-.6.7-.9A2.5 2.5 0 0 0 12 7Zm-.8 7.5h1.6V16h-1.6v-1.5Z" fill="#000" /></svg>,
  diamond: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l3 5-9 13L3 8l3-5Z" /></svg>,
};

/* ---------- data: exact transactions ---------- */
const OCT30 = [
  { kind: "bolt", name: "Bolt", time: "3:37 AM", amt: "-€16.50" },
  { kind: "card", name: "Money added via ··7931", time: "3:36 AM", amt: "+€20", in: true, add: true },
  { kind: "MS", name: "Mohit Sanjay Rajput", time: "12:33 AM", sub: "Sent from Revolut", amt: "-€2,400", dir: "out" },
  { kind: "LJ", name: "Leonardo Jo", time: "12:33 AM", sub: "Half of Bonus", amt: "+€500", in: true, dir: "in", detail: true },
  { kind: "LJ", name: "Leonardo Jo", time: "12:33 AM", amt: "+€1,650", in: true, dir: "in" },
  { kind: "LJ", name: "Leonardo Jo", time: "12:32 AM", amt: "+€247.50", in: true, dir: "in" },
];
const OCT29 = [{ kind: "vivari", name: "Vivari", time: "3:20 PM", amt: "-€4.10" }];

function TxLogo({ t }: { t: typeof OCT30[number] }) {
  let inner: React.ReactNode, bg = "#2a2a2e", color = "#fff";
  if (t.kind === "bolt") { bg = "#34d186"; inner = <b style={{ fontSize: 15, color: "#063" }}>Bolt</b>; }
  else if (t.kind === "card") { bg = "#4a0f2e"; inner = <span style={{ fontSize: 11, color: "#e78" }}>•• 7931</span>; }
  else if (t.kind === "vivari") { bg = "#111"; inner = <b style={{ fontSize: 13, color: "#ffd400" }}>VA</b>; }
  else { bg = "#2f2f35"; inner = <span style={{ fontSize: 15 }}>{t.kind}</span>; if (t.kind === "LJ") color = "#d8c7a0"; }
  const ring = t.kind === "LJ" ? { border: "2px solid #b79b6a" } : {};
  return (
    <div className="rv-tx-logo round" style={{ background: bg, color, ...ring }}>
      {inner}
      {t.dir && <span className="rv-tx-badge">{t.dir === "in" ? I.arrowIn : I.send}</span>}
      {t.add && <span className="rv-tx-badge">{I.plus}</span>}
    </div>
  );
}

const amt = (s: string) => {
  const m = s.match(/^([+-]?€[\d,]+)(\.\d+)?$/);
  if (!m) return s;
  return (<><span>{m[1]}</span>{m[2] && <span className="dec">{m[2]}</span>}</>);
};

export default function Dashboard() {
  const [stage, setStage] = useState<"splash" | "faceid" | "app">("splash");
  const [faceOut, setFaceOut] = useState(false);
  const [checked, setChecked] = useState(false);
  const [view, setView] = useState<"home" | "activity">("home");
  const [detail, setDetail] = useState(false);
  const [profile, setProfile] = useState(false);
  const [tab, setTab] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setStage("faceid"), 1100);
    return () => clearTimeout(t);
  }, []);

  function runFaceId() {
    if (checked) return;
    setChecked(true);
    setTimeout(() => setFaceOut(true), 520);
    setTimeout(() => setStage("app"), 920);
  }
  useEffect(() => {
    if (stage === "faceid") { const t = setTimeout(runFaceId, 1700); return () => clearTimeout(t); }
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="rv">
      <div className="rv-app">
        {/* SPLASH */}
        {stage === "splash" && (
          <div className="rv-splash"><RWord /></div>
        )}

        {/* FACE ID */}
        {stage === "faceid" && (
          <div className={"rv-screen rv-bg rv-lock" + (faceOut ? " out" : "")}>
            <div className="rv-safe-t" />
            <div className="rv-lock-inner">
              <div className="rv-lock-ava"><img src="/revolut/profile.jpg" alt="" /></div>
              <div className="rv-lock-hi">Welcome back, Mohit</div>
              <button className={"rv-faceid" + (checked ? "" : " scan")} onClick={runFaceId}>
                {checked ? (
                  <svg className="rv-check" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" /><path d="M14 24l7 7 13-14" /></svg>
                ) : (
                  <svg className="rv-faceid-ico" viewBox="0 0 64 64">
                    <path d="M8 20V12a4 4 0 0 1 4-4h8M56 20V12a4 4 0 0 0-4-4h-8M8 44v8a4 4 0 0 0 4 4h8M56 44v8a4 4 0 0 1-4 4h-8" />
                    <line x1="22" y1="26" x2="22" y2="32" /><line x1="42" y1="26" x2="42" y2="32" />
                    <path d="M32 26v8h-4" /><path d="M24 42c2.4 2.2 5 3 8 3s5.6-.8 8-3" />
                  </svg>
                )}
                <span className="rv-faceid-lbl">{checked ? "" : "Face ID"}</span>
              </button>
            </div>
          </div>
        )}

        {/* APP */}
        {stage === "app" && (
          <>
            {view === "home" ? <Home onProfile={() => setProfile(true)} onActivity={() => setView("activity")} />
              : <Activity onBack={() => setView("home")} onDetail={() => setDetail(true)} />}

            <nav className="rv-nav">
              {[
                { i: I.home, l: "Home", cls: "rv-nav-home" },
                { i: I.invest, l: "Invest" },
                { i: I.pay, l: "Payments" },
                { i: I.crypto, l: "Crypto" },
                { i: I.rev, l: "RevPoints" },
              ].map((n, k) => (
                <button key={n.l} className={(n.cls || "") + (tab === k ? " on" : "")} onClick={() => { setTab(k); setView("home"); }}>
                  {n.i}<span>{n.l}</span>
                </button>
              ))}
            </nav>

            {detail && <Detail onClose={() => setDetail(false)} />}
            {profile && <Profile onClose={() => setProfile(false)} />}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- HOME ---------- */
function Home({ onProfile, onActivity }: { onProfile: () => void; onActivity: () => void }) {
  return (
    <div className="rv-screen rv-bg">
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-top">
          <button className="rv-ava-sm" onClick={onProfile} style={{ border: 0, padding: 0, background: "none" }}>
            <img src="/revolut/profile.jpg" alt="" />
          </button>
          <button className="rv-search">{I.search}<span>Search</span></button>
          <button className="rv-ico-btn">{I.chart}</button>
          <button className="rv-ico-btn">{I.card}</button>
        </div>

        <div className="rv-hero">
          <div className="rv-hero-label">Personal · EUR</div>
          <div className="rv-amount"><span className="cur">€</span><span className="int">1</span><span className="dec">.74</span></div>
          <div className="rv-iban">{I.bank}LT91 3250 0404 0272 0507</div>
          <div><button className="rv-pill" onClick={onActivity}>Accounts</button></div>
        </div>

        <div className="rv-actions">
          {[{ i: I.plus, l: "Add money" }, { i: I.move, l: "Move" }, { i: I.bank, l: "Details" }, { i: I.more, l: "More" }].map((a) => (
            <button className="rv-action" key={a.l}><span className="rv-action-ico">{a.i}</span><span>{a.l}</span></button>
          ))}
        </div>

        <div className="rv-sheet">
          <div className="rv-alert">
            <div className="rv-alert-head">
              <span className="rv-alert-ico">{I.warn}</span>
              <div><b>Avoid account limits</b><p>Update your ID documents by April 29, 2027</p></div>
            </div>
            <button className="rv-alert-btn">Upload documents</button>
          </div>

          <button className="rv-tx" onClick={onActivity}>
            <div className="rv-tx-logo round" style={{ background: "#1fc7d4", color: "#063", fontSize: 13 }}>Canva
              <span className="rv-tx-badge" style={{ background: "#ff3b30" }}><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg></span>
            </div>
            <div className="rv-tx-mid"><b>Canva</b><span>Today, 3:38 AM · You blocked Canva from charging your account. Unblock payments to try again</span></div>
            <div className="rv-tx-amt strike">€12</div>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- ACTIVITY ---------- */
function Activity({ onBack, onDetail }: { onBack: () => void; onDetail: () => void }) {
  const months = ["August", "September", "October", "November"];
  const [m, setM] = useState(2);
  return (
    <div className="rv-screen" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-act-head">
          <button className="rv-back" onClick={onBack}>{I.back}</button>
          <div className="rv-act-amt">€5<span className="dec">.73</span></div>
          <div className="rv-act-sub">October 30, 3:37 AM</div>
        </div>
        <div className="rv-months">
          {months.map((mm, k) => (
            <button key={mm} className={"rv-month" + (m === k ? " on" : "")} onClick={() => setM(k)}>{mm}</button>
          ))}
        </div>

        <div className="rv-act-list">
          <div className="rv-group">
            {OCT30.map((t, i) => (
              <button key={i} className="rv-tx" onClick={t.detail ? onDetail : undefined}>
                <TxLogo t={t} />
                <div className="rv-tx-mid"><b>{t.name}</b>{t.sub ? <span>{t.time} · {t.sub}</span> : <span>{t.time}</span>}</div>
                <div className={"rv-tx-amt" + (t.in ? " in" : "")}>{amt(t.amt)}</div>
              </button>
            ))}
          </div>

          <div className="rv-date-h"><b>October 29</b><span>+€4.73</span></div>
          <div className="rv-group">
            {OCT29.map((t, i) => (
              <button key={i} className="rv-tx">
                <TxLogo t={t} />
                <div className="rv-tx-mid"><b>{t.name}</b><span>{t.time}</span></div>
                <div className="rv-tx-amt">{amt(t.amt)}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- TRANSACTION DETAIL (Leonardo Jo +€500) ---------- */
function Detail({ onClose }: { onClose: () => void }) {
  return (
    <div className="rv-detail">
      <div className="rv-safe-t" />
      <div className="rv-detail-top">
        <button className="rv-rbtn" onClick={onClose}>✕</button>
        <button className="rv-rbtn">⋯</button>
      </div>
      <div className="rv-detail-body">
        <div className="rv-detail-ava" style={{ color: "#d8c7a0" }}>LJ
          <span className="rv-tx-badge" style={{ right: 4, bottom: 4 }}>{I.arrowIn}</span>
        </div>
        <div className="rv-detail-name">Leonardo Jo</div>
        <div className="rv-detail-amt">+€500</div>
        <div className="rv-detail-date">Oct 30, 12:33 AM</div>

        <div className="rv-chips">
          <button className="rv-dchip pri">{I.send}Send</button>
          <button className="rv-dchip">{I.req}Request</button>
          <button className="rv-dchip">{I.cal}Schedule</button>
        </div>

        <div className="rv-row-card">
          <div className="rv-drow rv-note" style={{ display: "block" }}><div className="k">Note</div><div className="v">Half of Bonus</div></div>
        </div>

        <div className="rv-row-card">
          <div className="rv-drow"><span className="k">To</span><span className="v g"><RMark size={16} color="#0cc96a" />Personal · EUR</span></div>
          <div className="rv-drow"><span className="k">Confirmation</span><span className="v g">{I.dl}Download</span></div>
        </div>

        <div className="rv-row-card">
          <div className="rv-drow"><span className="k" style={{ color: "#b7b7bd" }}>Exclude from analytics</span><span className="rv-toggle" /></div>
          <div className="rv-drow"><span className="k">Category</span><span className="v g">{I.pay}Transfers</span></div>
          <div className="rv-drow"><span className="k">Total received</span><span className="v">€13,705.65</span></div>
          <div className="rv-drow"><span className="v">See all 21 transactions</span><span className="k">›</span></div>
        </div>
      </div>
    </div>
  );
}

/* ---------- PROFILE ---------- */
function Profile({ onClose }: { onClose: () => void }) {
  const rows = [
    { i: I.mail, b: "Invite friends", s: "Earn €70 or more" },
    { i: I.chat, b: "Chats", n: "19" },
    { i: I.person, b: "Personal info" },
    { i: I.bank, b: "Account details" },
    { i: I.shield, b: "Security" },
    { i: I.doc, b: "Documents and statements" },
    { i: I.faq, b: "FAQ" },
  ];
  return (
    <div className="rv-profile">
      <div className="rv-prof-bg" />
      <div className="rv-safe-t" />
      <div className="rv-prof-top">
        <button className="rv-rbtn" onClick={onClose}>✕</button>
        <button className="rv-upgrade">{I.diamond}Upgrade</button>
      </div>
      <div className="rv-prof-head">
        <div className="rv-prof-ava"><img src="/revolut/profile.jpg" alt="" /></div>
        <div className="rv-prof-name">Mohit Rajput</div>
        <div className="rv-prof-handle">@mohit2bn1 <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm9-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 14h7v7H3v-7Zm2 2v3h3v-3H5Zm11-2h5v2h-5v-2Zm0 3h2v2h-2v-2Zm3 0h2v5h-5v-2h3v-3Z" /></svg></div>
      </div>

      <div className="rv-premium">
        <div><b>Premium</b><p>View plan benefits</p></div>
        <span className="chev">›</span>
      </div>

      <div className="rv-menu">
        {rows.map((r) => (
          <div className="rv-mrow" key={r.b}>
            <span className="lead" style={{ display: "grid", placeItems: "center" }}>{r.i}</span>
            <div className="t"><b>{r.b}</b>{r.s && <span>{r.s}</span>}</div>
            {r.n ? <span className="rv-badge-n">{r.n}</span> : <span style={{ color: "#8a8a92", fontSize: 22 }}>›</span>}
          </div>
        ))}
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}
