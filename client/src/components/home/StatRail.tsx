/** Coloured cards on a phone, swiped sideways. Each opens or filters something. */
import { cn } from "@/lib/utils";
import { Link } from "wouter";

export type Show = "all" | "next" | "sent" | "you";

const Cards = () => (
  <svg viewBox="0 0 40 40" className="hs-art hs-fan" fill="#fff" stroke="#10201A" strokeWidth="2" aria-hidden>
    <rect x="7" y="9" width="18" height="25" rx="4" fill="#4FE0A0" />
    <rect x="11" y="7" width="18" height="25" rx="4" fill="#FFC53D" />
    <rect x="15" y="6" width="18" height="25" rx="4" />
  </svg>
);
const Hand = () => (
  <svg viewBox="0 0 24 24" className="hs-art hs-tilt" fill="#fff" stroke="#10201A" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
    <path d="M8 13V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11 6a1.5 1.5 0 0 1 3 0v8c0 4-2 7-6 7s-5-2-7.5-6.500c-.8-1.500 1.300-2.700 2.300-1.300z" />
  </svg>
);
const Bars = () => (
  <svg viewBox="0 0 40 40" className="hs-art hs-bars" fill="#0B7F50" aria-hidden>
    <rect x="6" y="22" width="6" height="12" rx="1.5" />
    <rect x="17" y="15" width="6" height="19" rx="1.5" />
    <rect x="28" y="7" width="6" height="27" rx="1.5" />
  </svg>
);

const card = "hs-stat relative h-[5.125rem] w-[9.125rem] shrink-0 snap-start flex flex-col items-start overflow-hidden rounded-[1.125rem] px-3 py-2.5 text-left no-underline transition-transform active:scale-95";
const Words = ({ n, label }: { n: number; label: string }) => (
  <>
    <span className="loud block text-3xl font-extrabold leading-none tabular-nums">{n}</span>
    <span className="mt-1 block text-sm font-semibold leading-tight">{label}</span>
  </>
);

export default function StatRail({ toPick, needsYou, sentThisWeek, show, onShow, addCity, adding, onAddCity }: {
  /** Matched jobs still waiting for a yes or a skip. */
  toPick: number;
  needsYou: number;
  sentThisWeek: number;
  show: Show;
  onShow: (show: Show) => void;
  /** The city that would let the most jobs in. */
  addCity: { city: string; count: number } | null;
  adding: boolean;
  onAddCity: (city: string) => void;
}) {
  const pick = (id: Show) => ({ type: "button" as const, "aria-pressed": show === id, onClick: () => onShow(show === id ? "all" : id) });
  return (
    <div className="hs-rail">
      <Link href="/recommended" className={cn(card, "bg-night text-white")}><Words n={toPick} label={toPick === 1 ? "new job to pick" : "new jobs to pick"} /><Cards /></Link>
      <button {...pick("you")} className={cn(card, "bg-[#FFD9CB] text-coal aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-coal")}><Words n={needsYou} label={needsYou === 1 ? "needs you" : "need you"} /><Hand /></button>
      <button {...pick("sent")} className={cn(card, "bg-[#E4F6EC] text-coal aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-coal")}><Words n={sentThisWeek} label="sent this week" /><Bars /></button>
      {addCity && (
        <button type="button" disabled={adding} onClick={() => onAddCity(addCity.city)} className={cn(card, "w-[11rem] bg-sun text-coal")}>
          <span className="loud block text-3xl font-extrabold leading-none tabular-nums">+{addCity.count}</span>
          <span className="mt-1 block text-sm font-semibold leading-tight">{addCity.count === 1 ? "job" : "jobs"} if you add {addCity.city}</span>
        </button>
      )}
    </div>
  );
}
