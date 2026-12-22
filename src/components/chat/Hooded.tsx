"use client";
import dynamic from "next/dynamic";
import { useState } from "react";

const Hoodie3D = dynamic(() => import("./Hoodie3D"), { ssr: false });
const POSTER = "/hoodie/poster.webp";

/** The developer: someone in a black hoodie whose face is only shadow. A picture of the model until the 3D one is
 *  ready, and instead of it where the browser has no WebGL. */
export default function Hooded() {
  const [s, setS] = useState<"wait" | "live" | "flat">("wait");
  return (
    <div className={`ch-stage ${s}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small, already webp */}
      <img src={POSTER} alt={s === "flat" ? "Someone in a black hoodie, face hidden" : ""} draggable={false} />
      {s !== "flat" && <Hoodie3D onReady={() => setS("live")} onFail={() => setS("flat")} />}
    </div>
  );
}

/** the same picture, small, for the panel's header */
export function HoodFace() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={POSTER} alt="" draggable={false} />;
}

/** the hoodie's outline as a one-colour icon, for nav buttons */
export function HoodIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden focusable="false">
      <path fillRule="evenodd" d="M12 1 7 5.300C5.900 6.800 6.100 9 6.700 11l.4 3.300-4 1.700C1.700 16.800 1 18.500 1 21v1c0 .6.4 1 1 1h20c.6 0 1-.4 1-1v-1c0-2.500-.7-4.200-2.100-5l-4-1.700.4-3.300c.6-2 .8-4.200-.3-5.700zm0 4.200 3.700 2.300c.3 3-1.400 6-3.700 8-2.300-2-4-5-3.700-8z" />
    </svg>
  );
}
