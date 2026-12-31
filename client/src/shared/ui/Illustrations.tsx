/**
 * HexaCV's own drawings. One recipe: charcoal outline, pale mint fill and a single
 * green line that climbs, as in the mark. Decorative, so hidden from screen readers.
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

const soft = "var(--primary-soft)";
const paper = "var(--card)";
const green = "var(--primary)";

function Art({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 160 112"
      className={cn("h-28 w-40 text-foreground", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      {children}
    </svg>
  );
}

const Climb = ({ d }: { d: string }) => <path d={d} pathLength={1} className="hx-draw" stroke={green} strokeWidth="4" />;

/** A CV, the job it was sent for and the reply, on one climbing line. For the dark sign-in panel. */
export function SignInArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 200"
      className={cn("h-auto w-full max-w-[22.5rem] text-foreground", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
    >
      <path d="M8 176 352 36" pathLength={1} className="hx-draw" stroke={green} strokeWidth="6" />
      <rect x="22" y="78" width="84" height="112" rx="8" fill={paper} />
      <path d="M36 96h34" strokeWidth="4" />
      <path d="M36 110h56M36 128h56M36 138h46M36 156h56M36 166h38" opacity=".55" />
      <rect x="136" y="62" width="106" height="72" rx="10" fill={paper} />
      <rect x="148" y="74" width="20" height="20" rx="5" fill={soft} stroke="none" />
      <path d="M178 80h46M178 90h30" />
      <path d="M148 108h30M186 108h22M148 120h44" opacity=".55" />
      <path d="M270 14h64a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8h-42l-14 12V66h-8a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill={soft} />
      <path d="m284 40 11 11 24-24" pathLength={1} className="hx-draw" style={{ "--delay": "700ms" } as CSSProperties} stroke={green} strokeWidth="5" />
    </svg>
  );
}

/** Listings, one of them picked out. */
export function FindArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <rect x="14" y="14" width="86" height="24" rx="6" fill={paper} />
      <path d="M24 23h34M24 30h20" opacity=".55" />
      <rect x="22" y="44" width="98" height="28" rx="6" fill={soft} />
      <path d="M33 54h40M33 62h24" />
      <rect x="14" y="78" width="86" height="24" rx="6" fill={paper} />
      <path d="M24 87h30M24 94h22" opacity=".55" />
      <circle cx="122" cy="58" r="20" fill={paper} />
      <path d="m136.5 72.5 12 12" />
      <Climb d="m113 60 6 6 13-15" />
    </Art>
  );
}

/** A page with one line rewritten beside the original. */
export function TailorArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <rect x="18" y="12" width="66" height="88" rx="6" fill={paper} />
      <path d="M29 25h26M29 34h42M29 58h42M29 67h34M29 82h42M29 91h22" opacity=".55" />
      <rect x="26" y="41" width="50" height="10" rx="3" fill={soft} stroke="none" />
      <path d="M29 46h38" />
      <rect x="92" y="36" width="54" height="40" rx="6" fill={soft} />
      <path d="M101 48h34M101 57h26" />
      <Climb d="M76 46 92 41M124 68l5 4 10-11" />
    </Art>
  );
}

/** Stages joined by a climbing line. */
export function ProgressArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <path d="M14 100h132" opacity=".35" />
      <rect x="18" y="74" width="26" height="26" rx="5" fill={paper} />
      <rect x="54" y="58" width="26" height="42" rx="5" fill={paper} />
      <rect x="90" y="42" width="26" height="58" rx="5" fill={paper} />
      <path d="M126 100V34a5 5 0 0 1 5-5h11a5 5 0 0 1 5 5v66" fill={soft} />
      <Climb d="m20 58 114-44" />
      <circle cx="137" cy="13" r="5" fill={paper} stroke={green} strokeWidth="3" />
    </Art>
  );
}

/** A question and the answer being written. */
export function InterviewArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <path d="M20 14h72a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H40L28 61V50h-8a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" fill={paper} />
      <path d="M26 27h54M26 37h34" opacity=".55" />
      <path d="M68 58h72a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6h-6v10l-11-10H68a6 6 0 0 1-6-6V64a6 6 0 0 1 6-6z" fill={soft} />
      <path d="M74 71h48" />
      <Climb d="m74 84 40-5" />
    </Art>
  );
}

/** An empty place, ready for the first thing. */
export function EmptyArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <path d="M22 58 38 28a6 6 0 0 1 5-3h74a6 6 0 0 1 5 3l16 30v32a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill={paper} />
      <path d="M22 58h34l7 13h34l7-13h34v32a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill={soft} />
      <Climb d="m62 46 36-14" />
    </Art>
  );
}

/** A plan climbing over three stages to a flag. */
export function GrowthArt({ className }: { className?: string }) {
  return (
    <Art className={className}>
      <path d="M12 98h36V80h36V60h36V40h28" />
      <path d="M12 98h36V80h36V60h36V40h28v58z" fill={soft} stroke="none" opacity=".8" />
      <path d="M12 98h36V80h36V60h36V40h28" />
      <path d="M134 40V12" />
      <path d="M134 13h16l-5 6 5 6h-16z" fill={paper} />
      <Climb d="m16 82 98-52" />
    </Art>
  );
}
