import { block } from "./styles";

const STEPS = [
  {
    num: "01",
    title: "Understand your career",
    text: "Upload your CV once. HexaCV reads your real skills, experience, target roles and salary expectations.",
  },
  {
    num: "02",
    title: "Find verified openings",
    text: "Pull roles directly from public ATS boards and India listings, with duplicate filtering and caution flags.",
  },
  {
    num: "03",
    title: "Apply with control",
    text: "Review grounded resume edits and send tailored applications through your own authorized Gmail.",
  },
  {
    num: "04",
    title: "Track what happens next",
    text: "One table for queued emails, sent applications, recruiter replies, interviews and follow-up dates.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-t border-border bg-background">
      <div className={block}>
        <div className="max-w-[60ch]">
          <h2 id="how-title" className="font-display text-[1.75rem] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[2.25rem]">
            Your job search, handled.{" "}
            <span className="font-normal text-muted-foreground">One profile, four calm steps.</span>
          </h2>
        </div>

        <ol className="mt-10 grid list-none gap-0 divide-y divide-border border-y border-border p-0 md:grid-cols-4 md:divide-x md:divide-y-0">
          {STEPS.map(({ num, title, text }) => (
            <li key={num} className="py-6 md:px-6 md:first:pl-0 md:last:pr-0">
              <span className="font-mono text-xs font-medium text-primary tabular-nums">{num}</span>
              <h3 className="mt-2.5 text-[15px] font-semibold text-foreground">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
