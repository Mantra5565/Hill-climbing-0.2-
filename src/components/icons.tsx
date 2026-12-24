import type { ReactNode } from "react";
import type { PartKey, SpecialKind } from "../game/config";

export function CoinIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10.5" fill="#ffd02b" stroke="#1f1613" strokeWidth="2" />
      <circle cx="12" cy="12" r="7" fill="none" stroke="#fff2a0" strokeWidth="1.8" />
      <path d="M12 7.5v9" stroke="#b27a00" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

const line = (children: ReactNode, className: string) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const PauseIcon = () => line(<path d="M8 5v14M16 5v14" strokeWidth="4" />, "h-6 w-6");
export const SoundIcon = ({ off }: { off: boolean }) =>
  line(
    <>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {off ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9.5a4 4 0 010 5M18.5 7a8 8 0 010 10" />}
    </>,
    "h-6 w-6",
  );
export const LockIcon = () =>
  line(
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" fill="currentColor" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>,
    "h-4 w-4",
  );

export function PartIcon({ part, special }: { part: PartKey; special: SpecialKind }) {
  const cls = "h-full w-full";
  if (part === "engine")
    return line(<path d="M4 10v7M4 13.5h3M7 10h3l2-2h4v3h2l1-1h1v8h-1l-1-1h-2l-1.5 2H10l-2-2H7zM10 8V5M8 5h5" />, cls);
  if (part === "suspension") return line(<path d="M8 3h8M8 21h8M12 3v2M12 19v2M7 7l10 2.5L7 12l10 2.5L7 17M7 7l5-2M7 17l5 2" />, cls);
  if (part === "tires")
    return line(
      <>
        <circle cx="12" cy="12" r="9" strokeWidth="3.6" strokeDasharray="3.6 2" strokeLinecap="butt" />
        <circle cx="12" cy="12" r="4" />
      </>,
      cls,
    );
  if (special === "4wd")
    return line(<path d="M4 4v5M20 4v5M4 15v5M20 15v5M4 6.5h16M4 17.5h16M12 6.5v11M9.5 12h5" />, cls);
  if (special === "air") return line(<path d="M4 14a8 8 0 0114-5M18 4v5h-5M6 19h12" />, cls);
  return line(<path d="M4 6h16v4H4zM8 10v3M16 10v3M12 13v7M9 17.5l3 3 3-3" />, cls);
}
