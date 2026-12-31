/**
 * One job followed through HexaCV: found, tailored for, answered. The three panels sit
 * on the climbing line from the mark. Built from the app's own pieces, with example data.
 */
import { Check, FileText, Mic } from "lucide-react";
import { Chip } from "@/components/jobs/parts";

const panel = "relative rounded-2xl border border-border bg-card p-4 shadow-float sm:p-5";

const FIT = [
  ["Bengaluru, one of your cities", true],
  ["Hybrid, as you asked", true],
  ["Asks for 2+ years, you have 1", false],
] as const;

export default function HeroVisual() {
  return (
    <figure className="relative m-0">
      <div className="relative isolate rounded-3xl bg-primary-soft px-4 py-6 sm:px-8 sm:py-8">
        {/* The line climbs behind the panels and leaves at the top right, like the crossbar of the H. */}
        <svg viewBox="0 0 560 560" preserveAspectRatio="none" className="absolute inset-0 -z-10 h-full w-full" aria-hidden focusable="false">
          <path d="M0 505 L560 75" pathLength={1} className="hx-draw" fill="none" stroke="var(--primary)" strokeWidth="14" vectorEffect="non-scaling-stroke" opacity=".9" />
        </svg>

        <section aria-label="Example job fit" className={`${panel} settle-in sm:ml-auto sm:w-[86%]`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-bold leading-snug tracking-tight">Junior frontend developer</p>
              <p className="text-sm text-muted-foreground">Example company, posted 2 days ago</p>
            </div>
            <span className="shrink-0 rounded-full bg-warning-soft px-3 py-1 text-sm font-semibold text-warning">Some gaps</span>
          </div>
          <ul className="mt-3 list-none space-y-1.5 text-sm">
            {FIT.map(([text, ok]) => (
              <li key={text} className="flex items-center gap-2">
                {ok ? (
                  <Check className="size-4 shrink-0 text-success" aria-hidden />
                ) : (
                  <span className="mx-1 size-2 shrink-0 rounded-full bg-warning" aria-hidden />
                )}
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip tone="have">React</Chip>
            <Chip tone="have">JavaScript</Chip>
            <Chip tone="have">SQL</Chip>
            <Chip tone="missing">Docker</Chip>
          </div>
        </section>

        <section
          aria-label="Example resume suggestion"
          className={`${panel} settle-in mt-4 sm:w-[84%]`}
          style={{ "--delay": "120ms" } as React.CSSProperties}
        >
          <p className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="size-4 text-primary" aria-hidden /> Suggested for this job
          </p>
          <p className="mt-2.5 text-sm leading-relaxed">
            <del className="hx-removed">Made a booking site for the library.</del>{" "}
            <ins className="hx-added">Built a React booking site for the college library.</ins>
          </p>
          <p className="mt-3 text-[13px] text-muted-foreground">Uses only what your CV already says. You decide.</p>
        </section>

        <section
          aria-label="Example interview reminder"
          className={`${panel} settle-in mt-4 flex items-center gap-3 sm:ml-auto sm:w-[78%]`}
          style={{ "--delay": "240ms" } as React.CSSProperties}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground" aria-hidden>
            <Mic className="size-5" />
          </span>
          <p className="min-w-0 text-sm">
            <span className="block font-semibold">Interview on Tuesday, 11:00</span>
            <span className="text-muted-foreground">Practise a question before you go</span>
          </p>
        </section>
      </div>
      <figcaption className="mt-3 text-center text-[13px] text-muted-foreground">
        Example data. Not a real person, job or employer.
      </figcaption>
    </figure>
  );
}
