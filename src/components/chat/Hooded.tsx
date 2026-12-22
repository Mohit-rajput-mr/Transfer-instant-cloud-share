import { useId } from "react";

/** The developer: someone in a hoodie whose face is only shadow. */
export default function Hooded({ size = 200, className = "" }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const u = (n: string) => `url(#${id}${n})`;
  return (
    <svg className={`ch-hood ${className}`} viewBox="0 0 240 220" width={size} height={(size * 220) / 240} aria-hidden focusable="false">
      <defs>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0.7"><stop offset="0" stopColor="#6a6f76" /><stop offset="0.32" stopColor="#363a3f" /><stop offset="1" stopColor="#15171a" /></linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a4e54" /><stop offset="0.45" stopColor="#24272b" /><stop offset="1" stopColor="#0f1113" /></linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#08090a" /><stop offset="0.55" stopColor="#1c1f22" /><stop offset="1" stopColor="#3a3e43" /></linearGradient>
        <radialGradient id={`${id}f`} cx="0.5" cy="0.42" r="0.6"><stop offset="0.55" stopColor="#000" /><stop offset="1" stopColor="#050505" /></radialGradient>
      </defs>
      {/* shoulders and chest */}
      <path d="M8 220c2-34 18-52 50-62l30-12h64l30 12c32 10 48 28 50 62z" fill={u("b")} />
      <path d="M52 220c0-18 3-30 9-40M188 220c0-18-3-30-9-40" stroke="#000" strokeOpacity="0.5" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <g className="ch-hood-head">
        {/* the hood, slightly peaked, falling onto the shoulders */}
        <path d="M121 10c-16 0-30 7-41 19-15 17-22 41-21 67 1 24-3 42-15 58 18 16 46 26 76 26s58-10 76-26c-12-16-16-34-15-58 1-26-6-50-21-67-11-12-23-19-39-19z" fill={u("h")} />
        <path d="M84 34c-13 18-18 40-17 64 1 22-2 40-9 54M158 36c12 17 16 38 15 62-1 22 2 40 9 54" stroke="#000" strokeOpacity="0.32" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* the lining, then nothing at all where a face would be */}
        <path d="M120 38c-29 0-45 26-45 60 0 36 20 66 45 66s45-30 45-66c0-34-16-60-45-60z" fill={u("l")} />
        <path d="M122 46c-26 0-39 23-39 53 0 32 17 58 38 58s39-26 39-58c0-30-13-53-38-53z" fill={u("f")} />
        <path d="M78 74c5-21 19-36 42-36" stroke="#b9c0c8" strokeOpacity="0.55" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      </g>
      {/* drawstrings */}
      <path d="M100 166c-2 14-3 24-2 38M141 166c2 12 3 20 2 32" stroke="#c9ced4" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M98 204v7M143 198v7" stroke="#7d838a" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}

/** the same figure as a one-colour icon, for nav buttons */
export function HoodIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden focusable="false">
      <path fillRule="evenodd" d="M12 1.5c-4.6 0-6.9 4-6.9 8.200 0 2.200-.5 3.700-1.500 5C1.900 15.800 1 17.900 1 21.300c0 .7.500 1.200 1.200 1.200h19.600c.7 0 1.200-.5 1.200-1.200 0-3.400-.9-5.500-2.600-6.600-1-1.300-1.500-2.800-1.500-5C18.900 5.500 16.600 1.500 12 1.500zm0 3.400c2.700 0 4.200 2.500 4.200 5.500s-1.900 5.700-4.200 5.700-4.200-2.700-4.200-5.700S9.300 4.900 12 4.900z" />
    </svg>
  );
}
