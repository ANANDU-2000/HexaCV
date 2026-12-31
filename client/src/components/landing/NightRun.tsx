/** One example night of Auto Apply, told as a list. Rows arrive in order; the words are always in the page. */
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type Row = { time: string; title: string; note: string; tag?: string; tone?: "skip" | "call"; icon: string };

const ROWS: Row[] = [
  { time: "11:40 pm", title: "Junior web developer", note: "Asks for React. Your CV has it.", tag: "Good fit", icon: "M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM17 17l5 5M9 12l2.2 2.2L15.500 10" },
  { time: "11:41 pm", title: "CV and email written", note: "Only facts from your own CV.", tag: "Ready", icon: "M7 3h10l5 5v17H7zM11 13h7M11 17h7M11 21h4" },
  { time: "11:45 pm", title: "Backend lead", note: "Asks for 5 years. You have 1.", tag: "Skipped", tone: "skip", icon: "M14 4a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM9 14h10" },
  { time: "9:00 am", title: "Sent from your Gmail", note: "At the hour you chose.", tag: "Sent", icon: "M3 13 25 4l-7 20-5-8zM13 16 25 4" },
  { time: "11:20 am", title: "Your phone rings", note: "This part is yours.", tone: "call", icon: "M8 4h4l2 6-3 2a13 13 0 0 0 5 5l2-3 6 2v4c0 2-1 3-3 3C12 23 5 16 5 7c0-2 1-3 3-3z" },
];

export default function NightRun() {
  return (
    <ol className="m-0 grid list-none gap-2 p-0">
      {ROWS.map((row, i) => (
        <li
          key={row.time}
          style={{ "--delay": `${250 + i * 550}ms` } as CSSProperties}
          className={cn(
            "rise-in grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-3 py-2.5 sm:gap-x-4 sm:px-4 sm:py-3",
            row.tone === "call" ? "bg-primary text-primary-foreground" : "bg-highlight-wash"
          )}
        >
          <svg
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn("size-7", row.tone === "skip" ? "text-warning" : row.tone !== "call" && "text-primary")}
            aria-hidden
          >
            <path d={row.icon} />
          </svg>
          <p className="min-w-0 leading-snug">
            <span className="block font-semibold">{row.title}</span>
            <span className={cn("block text-sm", row.tone !== "call" && "text-muted-foreground")}>{row.note}</span>
          </p>
          <p className="grid justify-items-end gap-1 text-right">
            <span className={cn("whitespace-nowrap text-[13px] tabular-nums", row.tone !== "call" && "text-muted-foreground")}>{row.time}</span>
            {row.tag && (
              <span
                className={cn(
                  "whitespace-nowrap rounded-full px-2 py-0.5 text-[13px] font-semibold",
                  row.tone === "skip" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary-dark"
                )}
              >
                {row.tag}
              </span>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}
