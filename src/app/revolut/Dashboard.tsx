"use client";

import { useEffect, useState, type ReactNode } from "react";

/* ---------- Revolut mark + wordmark ---------- */
function RMark({ size = 24, color = "#fff" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill={color} aria-hidden>
      <path d="M11 5h16.2C34.9 5 40 10.2 40 17.6c0 5.6-3.1 10.1-8.1 12L41 43h-9.8l-8.1-12H19.6v12H11V5Zm8.6 7.6v10.8h7c3.3 0 5.4-2.1 5.4-5.4s-2.1-5.4-5.4-5.4h-7Z" />
    </svg>
  );
}
function RWord() {
  return (
    <svg viewBox="0 0 320 70" fill="#fff" aria-label="Revolut">
      <path d="M0 4h26c13 0 22 8.7 22 21 0 9.3-5.2 16.8-13.4 19.9L50 66H33.6L21.4 48H14.4v18H0V4Zm14.4 12.6v19.3H24.8c5.8 0 9.4-3.7 9.4-9.6 0-6-3.6-9.7-9.4-9.7H14.4Z" />
      <text x="56" y="56" fontFamily="var(--font-display),Archivo,sans-serif" fontWeight="800" fontSize="58" letterSpacing="-1">evolut</text>
    </svg>
  );
}

/* ---------- icons ---------- */
const I: Record<string, ReactNode> = {
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" strokeLinecap="round" /></svg>,
  chart: <svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="12" width="4" height="8" rx="1" /><rect x="10" y="7" width="4" height="13" rx="1" /><rect x="17" y="3" width="4" height="17" rx="1" /></svg>,
  card: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M2.5 9.5h19" /></svg>,
  plus: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
  move: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h11l-3-3M20 17H9l3 3" /></svg>,
  bank: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M4 10h16M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18M12 3 4 7h16Z" /></svg>,
  more: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg>,
  back: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>,
  x: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  arrowIn: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l7 7 7-7M12 19V5" /></svg>,
  invest: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 18V9m5 9V5m5 13v-6m5 6V7" /></svg>,
  pay: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3" /></svg>,
  crypto: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm2.4 8.3c1 .3 1.7 1 1.7 2.1 0 1.3-1 2.2-2.6 2.4v1.4h-1.2v-1.3h-.9v1.3H10v-1.3H8v-1.3h.7c.3 0 .4-.1.4-.4V9.8c0-.3-.1-.4-.4-.4H8V8.1h2V6.8h1.2v1.3h.9V6.8h1.2v1.4c1.4.2 2.3 1 2.3 2.1Zm-3.9-.9v1.9h1.3c.7 0 1.1-.4 1.1-1s-.4-.9-1.1-.9h-1.3Zm0 3.1v2h1.5c.8 0 1.2-.4 1.2-1s-.4-1-1.2-1h-1.5Z" /></svg>,
  rev: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M12 2 20.5 7v10L12 22 3.5 17V7L12 2Z" /><path d="m12 8 1.1 2.4 2.6.3-1.9 1.8.5 2.6L12 13.9 9.6 15.1l.5-2.6-1.9-1.8 2.6-.3L12 8Z" fill="currentColor" stroke="none" /></svg>,
  dl: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" /></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13l-4-4M14 16l4-4" /></svg>,
  req: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H6l4-4M10 16l-4-4" /></svg>,
  cal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3.5" y="5" width="17" height="16" rx="3" /><path d="M3.5 9.5h17M8 3v4M16 3v4" strokeLinecap="round" /></svg>,
  split: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5" /></svg>,
  apple: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.3 12.6c0-2 1.6-3 1.7-3-1-1.4-2.4-1.6-3-1.6-1.3-.1-2.5.7-3.1.7-.6 0-1.6-.7-2.7-.7-1.4 0-2.7.8-3.4 2-1.5 2.5-.4 6.3 1 8.3.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7s1.6.7 2.7.6c1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.1-.8-2.1-3.1ZM14.4 6c.6-.7 1-1.6.9-2.6-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.5 1 .1 1.9-.5 2.5-1.2Z" /></svg>,
  bolt: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>,
  mail: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7 8-5H4l8 5Z" /></svg>,
  chat: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 3h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2Z" /></svg>,
  person: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0Z" /></svg>,
  shield: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" /></svg>,
  doc: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2h8l4 4v16H6V2Zm8 1.5V7h3.5L14 3.5Z" /></svg>,
  faq: <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10" /><path d="M12 7a2.6 2.6 0 0 0-2.6 2.6h1.6A1 1 0 1 1 12 10.6c-.7.3-1 .9-1 1.7v.5h1.5v-.4c0-.4.2-.6.7-.9A2.5 2.5 0 0 0 12 7Zm-.8 7.5h1.6V16h-1.6v-1.5Z" fill="#000" /></svg>,
  qr: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 3h7v7H3V3Zm2 2v3h3V5H5Zm9-2h7v7h-7V3Zm2 2v3h3V5h-3ZM3 14h7v7H3v-7Zm2 2v3h3v-3H5Zm11-2h5v2h-5v-2Zm0 3h2v2h-2v-2Zm3 0h2v5h-5v-2h3v-3Z" /></svg>,
  diamond: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 3h12l3 5-9 13L3 8l3-5Z" /></svg>,
  copy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></svg>,
  stmt: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>,
  dd: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" /></svg>,
  so: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7M21 4v4h-4" /></svg>,
  pie: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v9h9" /><circle cx="12" cy="12" r="9" /></svg>,
};

/* ---------- brand logo ---------- */
function Logo({ bg, fg = "#fff", txt, icon, ring, badge, sz = 15 }: { bg: string; fg?: string; txt?: string; icon?: ReactNode; ring?: boolean; badge?: "in" | "out" | "add"; sz?: number }) {
  return (
    <div className="rv-logo" style={{ background: bg, color: fg, fontSize: sz, ...(ring ? { border: "2px solid #b79b6a" } : {}) }}>
      {icon || txt}
      {badge && <span className="rv-badge">{badge === "in" ? I.arrowIn : badge === "add" ? I.plus : I.send}</span>}
    </div>
  );
}

type Tx = { id: string; logo: ReactNode; name: string; time: string; sub?: string; amt: string; amt2?: string; in?: boolean; strike?: boolean; note?: string; cat?: string };

const hostingerBlocked = (
  <div className="rv-logo" style={{ background: "#673de6", color: "#fff", fontSize: 18, fontWeight: 800 }}>H
    <span className="rv-badge" style={{ background: "#ff3b30" }}><svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" /></svg></span>
  </div>
);
const L = {
  apple: <Logo bg="#101014" icon={I.apple} />,
  spotify: <Logo bg="#1db954" txt="♪" sz={20} />,
  netflix: <Logo bg="#e50914" txt="N" sz={18} />,
  bolt: <Logo bg="#34d186" fg="#063" icon={I.bolt} />,
  vivari: <Logo bg="#111" fg="#ffd400" txt="VA" sz={13} />,
  card7931: <Logo bg="#4a0f2e" fg="#e78" txt="7931" sz={10} badge="add" />,
  hostinger: <Logo bg="#673de6" txt="H" sz={18} />,
  hostingerBlocked,
  msOut: <Logo bg="#2f2f35" txt="MS" badge="out" />,
  msIn: <Logo bg="#2f2f35" txt="MS" badge="add" />,
  lj: <Logo bg="#2f2f35" fg="#d8c7a0" txt="LJ" ring badge="in" />,
};

/* HOME recent (Today) — as per screenshot */
const HOME_TX: Tx[] = [
  { id: "h0", logo: L.msOut, name: "Mohit Sanjay Rajput", time: "Today, 5:16 PM", sub: "Sent from Revolut", amt: "-€285", cat: "Transfers" },
  { id: "h0b", logo: L.lj, name: "Leonardo Jo", time: "Today, 5:14 PM", sub: "Half of Bonus", amt: "+€285", in: true, note: "Half of Bonus", cat: "Transfers" },
  { id: "h1", logo: L.msOut, name: "Mohit Sanjay Rajput", time: "Today, 7:19 AM", amt: "-€40", cat: "Transfers" },
  { id: "h2", logo: L.hostinger, name: "Hostinger", time: "Today, 7:16 AM", amt: "-€22.27", amt2: "-$24.43", cat: "Services" },
  { id: "h3", logo: L.msIn, name: "MOHIT SANJAY RAJPUT", time: "Today, 7:13 AM", sub: "MOHIT SANJAY RAJPUT", amt: "+€23", in: true, cat: "Transfers" },
  { id: "h4", logo: L.hostingerBlocked, name: "Hostinger", time: "Today, 7:12 AM", sub: "You blocked Hostinger from charging your account. Unblock payments to try again", amt: "€22.27", strike: true, cat: "Services" },
  { id: "h5", logo: L.apple, name: "Apple", time: "Today, 12:13 AM", amt: "-€9.99", cat: "Entertainment" },
];

/* ACTIVITY */
const OCT30: Tx[] = [
  { id: "a1", logo: L.lj, name: "Leonardo Jo", time: "12:35 AM", sub: "Half of Bonus", amt: "+€285", in: true, note: "Half of Bonus", cat: "Transfers" },
  { id: "a2", logo: L.msOut, name: "Mohit Sanjay Rajput", time: "12:34 AM", sub: "Sent from Revolut", amt: "-€285", cat: "Transfers" },
  { id: "a3", logo: L.bolt, name: "Bolt", time: "3:37 AM", amt: "-€16.50", cat: "Transport" },
  { id: "a4", logo: L.card7931, name: "Money added via ··7931", time: "3:36 AM", amt: "+€20", in: true, cat: "Top-up" },
];
const OCT29: Tx[] = [{ id: "b1", logo: L.vivari, name: "Vivari", time: "3:20 PM", amt: "-€4.10", cat: "Shopping" }];

const splitAmt = (s: string) => {
  const m = s.match(/^([+-]?€[\d,]+)(\.\d+)?$/);
  if (!m) return <span>{s}</span>;
  return (<><span>{m[1]}</span>{m[2] && <span style={{ fontSize: "0.82em" }}>{m[2]}</span>}</>);
};

function TxRow({ t, onClick }: { t: Tx; onClick?: () => void }) {
  return (
    <button className="rv-tx rv-press" onClick={onClick}>
      {t.logo}
      <div className="rv-tx-mid"><b>{t.name}</b><span>{t.sub ? `${t.time} · ${t.sub}` : t.time}</span></div>
      <div className="rv-tx-amts">
        <div className={"rv-tx-amt" + (t.in ? " in" : t.strike ? " strike" : "")}>{splitAmt(t.amt)}</div>
        {t.amt2 && <div className="rv-tx-amt2">{t.amt2}</div>}
      </div>
    </button>
  );
}

/* ================= ROOT ================= */
export default function Dashboard() {
  const [stage, setStage] = useState<"splash" | "faceid" | "app">("splash");
  const [faceOut, setFaceOut] = useState(false);
  const [checked, setChecked] = useState(false);
  const [tab, setTab] = useState(0); // 0 home 1 invest 2 pay 3 crypto 4 rev
  const [activity, setActivity] = useState(false);
  const [detail, setDetail] = useState<Tx | null>(null);
  const [profile, setProfile] = useState(false);
  const [sheet, setSheet] = useState<null | "add" | "move" | "details" | "more">(null);
  const [toast, setToast] = useState("");

  function flash(m: string) { setToast(m); setTimeout(() => setToast(""), 1700); }

  useEffect(() => { const t = setTimeout(() => setStage("faceid"), 1050); return () => clearTimeout(t); }, []);
  function unlock() {
    if (checked) return;
    setChecked(true);
    setTimeout(() => setFaceOut(true), 560);
    setTimeout(() => setStage("app"), 960);
  }
  useEffect(() => { if (stage === "faceid") { const t = setTimeout(unlock, 1800); return () => clearTimeout(t); } }, [stage]); // eslint-disable-line

  const NAV = [
    { i: I.home ?? <RMark />, l: "Home" },
    { i: I.invest, l: "Invest" },
    { i: I.pay, l: "Payments" },
    { i: I.crypto, l: "Crypto" },
    { i: I.rev, l: "RevPoints" },
  ];

  return (
    <div className="rv">
      <div className="rv-app">
        {stage === "splash" && <div className="rv-splash"><RWord /></div>}

        {stage === "faceid" && (
          <div className={"rv-screen rv-bg rv-lock" + (faceOut ? " out" : "")}>
            <div className="rv-safe-t" />
            <div className="rv-lock-inner">
              <div className="rv-lock-ava"><img src="/revolut/profile.jpg" alt="" /></div>
              <div className="rv-lock-hi">Welcome back, Mohit</div>
              <button className={"rv-faceid" + (checked ? "" : " scan")} onClick={unlock}>
                {!checked && <span className="rv-scanline" />}
                {checked ? (
                  <svg className="rv-check" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" /><path d="M14 24l7 7 13-14" /></svg>
                ) : (
                  <svg className="rv-faceid-ico" viewBox="0 0 64 64">
                    <path d="M8 20V12a4 4 0 0 1 4-4h8M56 20V12a4 4 0 0 0-4-4h-8M8 44v8a4 4 0 0 0 4 4h8M56 44v8a4 4 0 0 1-4 4h-8" />
                    <line x1="22" y1="26" x2="22" y2="32" /><line x1="42" y1="26" x2="42" y2="32" />
                    <path d="M32 26v8h-4" /><path d="M24 42c2.4 2.2 5 3 8 3s5.6-.8 8-3" />
                  </svg>
                )}
                {!checked && <span className="rv-faceid-lbl">Face ID</span>}
              </button>
            </div>
          </div>
        )}

        {stage === "app" && (
          <>
            {activity ? (
              <Activity onBack={() => setActivity(false)} onDetail={(t) => setDetail(t)} />
            ) : (
              <div className="rv-view" key={tab} style={{ position: "absolute", inset: 0 }}>
                {tab === 0 && <Home onProfile={() => setProfile(true)} onActivity={() => setActivity(true)} onAction={setSheet} onDetail={(t) => setDetail(t)} />}
                {tab === 1 && <Invest />}
                {tab === 2 && <Payments flash={flash} />}
                {tab === 3 && <Crypto flash={flash} />}
                {tab === 4 && <RevPoints />}
              </div>
            )}

            <nav className="rv-nav">
              {NAV.map((n, k) => (
                <button key={n.l} className={"rv-press" + (tab === k && !activity ? " on" : "")} onClick={() => { setTab(k); setActivity(false); }}>
                  {tab === k && !activity && <span className="ind" />}
                  {n.i}<span>{n.l}</span>
                </button>
              ))}
            </nav>

            {detail && <Detail tx={detail} onClose={() => setDetail(null)} flash={flash} />}
            {profile && <Profile onClose={() => setProfile(false)} flash={flash} />}
            {sheet && <Sheet type={sheet} onClose={() => setSheet(null)} flash={flash} />}
            {toast && <div className="rv-toast">{toast}</div>}
          </>
        )}
      </div>
    </div>
  );
}

/* ================= HOME ================= */
function Home({ onProfile, onActivity, onAction, onDetail }: { onProfile: () => void; onActivity: () => void; onAction: (s: "add" | "move" | "details" | "more") => void; onDetail: (t: Tx) => void }) {
  return (
    <div className="rv-screen rv-bg">
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-top">
          <button className="rv-ava-sm rv-press" onClick={onProfile}><img src="/revolut/profile.jpg" alt="" /></button>
          <button className="rv-search rv-press" onClick={onActivity}>{I.search}<span>Search</span></button>
          <button className="rv-ico-btn rv-press" onClick={onActivity}>{I.chart}</button>
          <button className="rv-ico-btn rv-press" onClick={() => onAction("details")}>{I.card}</button>
        </div>

        <div className="rv-hero">
          <div className="rv-hero-label">Personal · EUR</div>
          <div className="rv-amount"><span className="cur">€</span><span className="int">1</span><span className="dec">.74</span></div>
          <div className="rv-iban">{I.bank}LT91 3250 0404 0272 0507</div>
          <div><button className="rv-pill rv-press" onClick={onActivity}>Accounts</button></div>
        </div>

        <div className="rv-actions">
          {([["add", I.plus, "Add money"], ["move", I.move, "Move"], ["details", I.bank, "Details"], ["more", I.more, "More"]] as const).map(([k, ic, l]) => (
            <button className="rv-action rv-press" key={l} onClick={() => onAction(k)}><span className="rv-action-ico">{ic}</span><span>{l}</span></button>
          ))}
        </div>

        <div className="rv-panel">
          <div className="rv-sec-h"><b>Today</b><a onClick={onActivity}>See all</a></div>
          <div className="rv-group">
            {HOME_TX.map((t) => <TxRow key={t.id} t={t} onClick={() => onDetail(t)} />)}
          </div>
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= ACTIVITY ================= */
function Activity({ onBack, onDetail }: { onBack: () => void; onDetail: (t: Tx) => void }) {
  const months = ["August", "September", "October", "November"];
  const [m, setM] = useState(2);
  return (
    <div className="rv-screen rv-view" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-ph" style={{ paddingTop: 6 }}>
          <button className="rv-rbtn rv-press" onClick={onBack}>{I.back}</button>
          <div className="rv-amount" style={{ margin: "12px 0 2px" }}><span className="int" style={{ fontSize: 40 }}>€5</span><span className="dec" style={{ fontSize: 24, color: "var(--mut)" }}>.73</span></div>
          <div className="sub">October 30, 3:37 AM</div>
        </div>
        <div className="rv-people" style={{ padding: "16px 14px 4px" }}>
          {months.map((mm, k) => (
            <button key={mm} className="rv-press" onClick={() => setM(k)} style={{ flex: "0 0 auto", padding: "8px 18px", borderRadius: 20, border: 0, background: m === k ? "#26262b" : "transparent", color: m === k ? "#fff" : "var(--dim)", fontSize: 16, fontWeight: 500 }}>{mm}</button>
          ))}
        </div>
        <div className="rv-list" style={{ padding: "6px 14px 0" }}>
          <div className="rv-group" style={{ padding: "4px 12px" }}>
            {OCT30.map((t) => <TxRow key={t.id} t={t} onClick={() => onDetail(t)} />)}
          </div>
          <div className="rv-date-h"><b>October 29</b><span style={{ color: "var(--mut)" }}>-€4.10</span></div>
          <div className="rv-group" style={{ padding: "4px 12px" }}>
            {OCT29.map((t) => <TxRow key={t.id} t={t} onClick={() => onDetail(t)} />)}
          </div>
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= INVEST ================= */
const STOCKS = [
  { s: "AAPL", n: "Apple", p: "€214.20", c: "+1.24%", up: true, bg: "#101014", fg: "#fff", ic: I.apple },
  { s: "TSLA", n: "Tesla", p: "€248.50", c: "-0.86%", up: false, bg: "#e31937", t: "T" },
  { s: "NVDA", n: "NVIDIA", p: "€132.90", c: "+3.11%", up: true, bg: "#76b900", fg: "#000", t: "N" },
  { s: "AMZN", n: "Amazon", p: "€201.40", c: "+0.42%", up: true, bg: "#ff9900", fg: "#111", t: "a" },
  { s: "MSFT", n: "Microsoft", p: "€421.10", c: "-0.19%", up: false, bg: "#2563eb", t: "M" },
];
function Invest() {
  return (
    <div className="rv-screen rv-view" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-ph">
          <h1>Invest</h1>
          <div className="big">€3.34</div>
          <div className="chg up">▲ €0.12 · +3.76% all time</div>
        </div>
        <div className="rv-list">
          <div className="rv-sec-h" style={{ padding: "6px 4px" }}><b>Your stocks</b><a style={{ color: "var(--mut)", fontSize: 14 }}>Discover</a></div>
          {STOCKS.map((x) => (
            <button key={x.s} className="rv-li rv-press">
              <Logo bg={x.bg} fg={x.fg || "#fff"} txt={x.t} icon={x.ic} sz={18} />
              <div className="nm"><b>{x.n}</b><span>{x.s}</span></div>
              <div className="rt"><b>{x.p}</b><span className={x.up ? "up" : "down"}>{x.c}</span></div>
            </button>
          ))}
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= PAYMENTS ================= */
const PEOPLE = [
  { n: "Leonardo", i: "LJ", bg: "#3a3a42", fg: "#d8c7a0" },
  { n: "Sanjay", i: "MS", bg: "#2f6df4" },
  { n: "Aisha", i: "A", bg: "#c2466b" },
  { n: "Tom", i: "T", bg: "#1f9d6b" },
  { n: "Priya", i: "P", bg: "#8b5cf6" },
];
function Payments({ flash }: { flash: (m: string) => void }) {
  return (
    <div className="rv-screen rv-view" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-ph"><h1>Payments</h1></div>
        <div className="rv-quad">
          {([[I.send, "Send", "To anyone, instantly"], [I.req, "Request", "Split or collect"], [I.bank, "Bank transfer", "To any account"], [I.split, "Split bills", "With your group"]] as const).map(([ic, b, s]) => (
            <button key={b} className="rv-qa rv-press" onClick={() => flash(`${b} — coming soon`)}>{ic}<b>{b}</b><span>{s}</span></button>
          ))}
        </div>
        <div className="rv-sec-h" style={{ padding: "6px 18px" }}><b>People</b></div>
        <div className="rv-people">
          {PEOPLE.map((p) => (
            <button key={p.n} className="rv-person rv-press" style={{ border: 0, background: "none" }} onClick={() => flash(`Pay ${p.n}`)}>
              <span className="av" style={{ background: p.bg, color: p.fg || "#fff" }}>{p.i}</span>
              <span>{p.n}</span>
            </button>
          ))}
        </div>
        <div className="rv-list">
          <div className="rv-sec-h" style={{ padding: "10px 4px 2px" }}><b>Scheduled</b></div>
          <div className="rv-group">
            <TxRow t={{ id: "s1", logo: L.netflix, name: "Netflix", time: "Dec 1 · Monthly", amt: "-€15.49" }} />
            <TxRow t={{ id: "s2", logo: L.spotify, name: "Spotify", time: "Dec 3 · Monthly", amt: "-€11.99" }} />
          </div>
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= CRYPTO ================= */
const COINS = [
  { s: "BTC", n: "Bitcoin", p: "€62,140", c: "+2.4%", up: true, bg: "#f7931a", t: "₿" },
  { s: "ETH", n: "Ethereum", p: "€3,284", c: "+1.1%", up: true, bg: "#627eea", t: "Ξ" },
  { s: "SOL", n: "Solana", p: "€168.20", c: "-3.2%", up: false, bg: "#14f195", fg: "#063", t: "◎" },
  { s: "XRP", n: "XRP", p: "€0.62", c: "+0.8%", up: true, bg: "#23292f", t: "X" },
  { s: "DOGE", n: "Dogecoin", p: "€0.14", c: "-1.5%", up: false, bg: "#c2a633", t: "Ð" },
];
function Crypto({ flash }: { flash: (m: string) => void }) {
  return (
    <div className="rv-screen rv-view" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-ph">
          <h1>Crypto</h1>
          <div className="big">€10.23</div>
          <div className="chg up">▲ €0.31 · +3.08% today</div>
        </div>
        <div className="rv-list">
          <div className="rv-sec-h" style={{ padding: "6px 4px" }}><b>Markets</b></div>
          {COINS.map((c) => (
            <button key={c.s} className="rv-li rv-press" onClick={() => flash(`${c.n} ${c.p}`)}>
              <Logo bg={c.bg} fg={c.fg || "#fff"} txt={c.t} sz={20} />
              <div className="nm"><b>{c.n}</b><span>{c.s}</span></div>
              <div className="rt"><b>{c.p}</b><span className={c.up ? "up" : "down"}>{c.c}</span></div>
            </button>
          ))}
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= REVPOINTS ================= */
function RevPoints() {
  const earn = [
    { i: I.card, b: "Pay with Revolut", s: "Earn points on every card payment" },
    { i: I.plane ?? I.send, b: "Book travel", s: "Up to 10 points per €1" },
    { i: I.rev, b: "Subscriptions", s: "Points on eligible plans" },
  ];
  return (
    <div className="rv-screen rv-view" style={{ background: "#0a0a0c" }}>
      <div className="rv-safe-t" />
      <div className="rv-scroll">
        <div className="rv-rev-hero">
          <div className="pts">{I.rev}2,480</div>
          <div className="l">RevPoints available</div>
        </div>
        <div className="rv-list">
          <div className="rv-sec-h" style={{ padding: "6px 4px" }}><b>Ways to earn</b></div>
          {earn.map((e) => (
            <div key={e.b} className="rv-li">
              <Logo bg="#1d1d23" icon={e.i} />
              <div className="nm"><b>{e.b}</b><span>{e.s}</span></div>
            </div>
          ))}
          <button className="rv-cta light rv-press" style={{ marginTop: 18 }}>Redeem points</button>
          <div className="rv-pad-b" />
        </div>
      </div>
    </div>
  );
}

/* ================= DETAIL ================= */
function Detail({ tx, onClose, flash }: { tx: Tx; onClose: () => void; flash: (m: string) => void }) {
  const [excl, setExcl] = useState(false);
  const amtStyle = tx.in ? { color: "var(--green)" } : tx.strike ? { color: "var(--dim)", textDecoration: "line-through" } : {};
  return (
    <div className="rv-overlay">
      <div className="rv-safe-t" />
      <div className="rv-ov-top">
        <button className="rv-rbtn rv-press" onClick={onClose}>{I.x}</button>
        <button className="rv-rbtn rv-press">⋯</button>
      </div>
      <div className="rv-ov-body">
        <div className="rv-d-logo">{tx.logo}</div>
        <div className="rv-d-name">{tx.name}</div>
        <div className="rv-d-amt" style={amtStyle}>{splitAmt(tx.amt)}</div>
        {tx.amt2 && <div className="rv-d-date" style={{ marginTop: 2 }}>{tx.amt2}</div>}
        <div className="rv-d-date">{tx.time}</div>

        <div className="rv-chips">
          <button className="rv-dchip pri rv-press" onClick={() => flash(`Send to ${tx.name}`)}>{I.send}Send</button>
          <button className="rv-dchip rv-press" onClick={() => flash(`Request from ${tx.name}`)}>{I.req}Request</button>
          <button className="rv-dchip rv-press" onClick={() => flash("Schedule payment")}>{I.cal}Schedule</button>
        </div>

        {tx.note && (
          <div className="rv-rowcard">
            <div className="rv-note" style={{ padding: "14px 16px" }}><div className="k">Note</div><div className="v">{tx.note}</div></div>
          </div>
        )}
        <div className="rv-rowcard">
          <div className="rv-drow"><span className="k">{tx.in ? "To" : "From"}</span><span className="v g"><RMark size={15} color="#0ac46b" />Personal · EUR</span></div>
          <div className="rv-drow"><span className="k">Category</span><span className="v g">{I.pay}{tx.cat || "Transfers"}</span></div>
          <div className="rv-drow"><span className="k">Status</span><span className="v" style={tx.strike ? { color: "var(--red)" } : { color: "var(--green)" }}>{tx.strike ? "Blocked" : "Completed"}</span></div>
        </div>
        <div className="rv-rowcard">
          <button className="rv-drow rv-press" onClick={() => flash("Downloading confirmation…")}><span className="k">Confirmation</span><span className="v g">{I.dl}Download</span></button>
          <button className="rv-drow rv-press" onClick={() => setExcl((e) => !e)}><span className="k">Exclude from analytics</span><span className={"rv-toggle" + (excl ? " on" : "")} /></button>
        </div>
      </div>
    </div>
  );
}

/* ================= PROFILE ================= */
function Profile({ onClose, flash }: { onClose: () => void; flash: (m: string) => void }) {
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
        <button className="rv-rbtn rv-press" onClick={onClose}>{I.x}</button>
        <button className="rv-upgrade rv-press" onClick={() => flash("Upgrade your plan")}>{I.diamond}Upgrade</button>
      </div>
      <div className="rv-prof-head">
        <div className="rv-prof-ava"><img src="/revolut/profile.jpg" alt="" /></div>
        <div className="rv-prof-name">Mohit Rajput</div>
        <div className="rv-prof-handle">@mohit2bn1 {I.qr}</div>
      </div>
      <button className="rv-premium rv-press" onClick={() => flash("Premium benefits")}>
        <div><b>Premium</b><p>View plan benefits</p></div><span className="chev">›</span>
      </button>
      <div className="rv-menu">
        {rows.map((r) => (
          <button className="rv-mrow rv-press" key={r.b} onClick={() => flash(r.b)}>
            <span className="lead">{r.i}</span>
            <div className="t"><b>{r.b}</b>{r.s && <span>{r.s}</span>}</div>
            {r.n ? <span className="rv-badge-n">{r.n}</span> : <span className="rv-chev">›</span>}
          </button>
        ))}
      </div>
      <div style={{ height: 40 }} />
    </div>
  );
}

/* ================= BOTTOM SHEET ================= */
function Sheet({ type, onClose, flash }: { type: "add" | "move" | "details" | "more"; onClose: () => void; flash: (m: string) => void }) {
  async function copy(v: string) {
    try { await navigator.clipboard?.writeText(v); } catch { /* ignore */ }
    flash("Copied");
  }
  return (
    <>
      <div className="rv-backdrop" onClick={onClose} />
      <div className="rv-sheet">
        <div className="rv-grab" />
        {type === "add" && (
          <>
            <h2>Add money</h2>
            <p className="lead-sub">to Personal · EUR</p>
            {([[I.apple, "Apple Pay", "Instant"], [I.card, "Debit card ··7931", "Instant · free"], [I.bank, "Bank transfer", "LT91 3250 0404 0272 0507"]] as const).map(([ic, b, s]) => (
              <button key={b} className="rv-opt rv-press" onClick={() => { onClose(); flash(`${b} selected`); }}><span className="oi">{ic}</span><span className="ot"><b>{b}</b><span>{s}</span></span><span className="rv-chev">›</span></button>
            ))}
            <button className="rv-cta rv-press" onClick={() => { onClose(); flash("Top up started"); }}>Continue</button>
          </>
        )}
        {type === "move" && (
          <>
            <h2>Move money</h2>
            <p className="lead-sub">Between your accounts</p>
            {([["Personal · EUR", "€1.74", "#2f6df4"], ["Savings · EUR", "€0.00", "#0ac46b"], ["USD · Account", "$0.00", "#8b5cf6"]] as const).map(([b, s, c]) => (
              <button key={b} className="rv-opt rv-press" onClick={() => { onClose(); flash(`Move to ${b}`); }}><span className="oi" style={{ background: c as string }}>{I.bank}</span><span className="ot"><b>{b}</b><span>{s}</span></span><span className="rv-chev">›</span></button>
            ))}
            <button className="rv-cta rv-press" onClick={() => { onClose(); flash("Transfer complete"); }}>Move money</button>
          </>
        )}
        {type === "details" && (
          <>
            <h2>Account details</h2>
            <p className="lead-sub">Personal · EUR</p>
            {([["Account holder", "Mohit Rajput"], ["IBAN", "LT91 3250 0404 0272 0507"], ["BIC", "REVOLT21"], ["Bank", "Revolut Bank UAB"], ["Address", "Konstitucijos ave. 21B, Vilnius"]] as const).map(([k, v]) => (
              <div key={k} className="rv-opt"><span className="ot"><span style={{ color: "var(--dim)", fontSize: 13 }}>{k}</span><b style={{ marginTop: 2 }}>{v}</b></span><button className="copy rv-press" onClick={() => copy(v)}>Copy</button></div>
            ))}
            <button className="rv-cta light rv-press" onClick={() => { onClose(); flash("Shared"); }}>Share details</button>
          </>
        )}
        {type === "more" && (
          <>
            <h2>More</h2>
            <p className="lead-sub">Quick actions</p>
            <div className="rv-grid4">
              {([[I.stmt, "Statements"], [I.dd, "Direct debits"], [I.so, "Standing orders"], [I.pie, "Analytics"], [I.qr, "My QR code"], [I.card, "Manage card"]] as const).map(([ic, b]) => (
                <button key={b} className="rv-gi rv-press" onClick={() => { onClose(); flash(b); }}>{ic}<b>{b}</b></button>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
