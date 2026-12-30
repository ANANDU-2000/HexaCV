/** One section per tool. Each has the shape its demonstration needs. */
import type { ReactNode } from "react";
import { Link } from "wouter";
import { EvidenceDemo, InterviewDemo, PlanDemo, TailorDemo, TrackerDemo } from "./demos";
import ScrollReveal from "./ScrollReveal";
import { block, h2, lead, textLink } from "./styles";

function Demo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <ScrollReveal className={className}>
      <figure className="m-0 rounded-2xl border border-border bg-card p-5 shadow-float sm:p-8">
        {children}
        <figcaption className="mt-5 text-sm text-muted-foreground">Example data</figcaption>
      </figure>
    </ScrollReveal>
  );
}

export default function ToolSections() {
  return (
    <>
      <section id="resume" aria-labelledby="resume-title" className="border-y border-border bg-muted">
        <div className={block}>
          <div className="grid gap-x-16 gap-y-4 lg:grid-cols-2 lg:items-end">
            <h2 id="resume-title" className={h2}>Better wording. The same facts.</h2>
            <div>
              <p className="type-lead">
                See each suggestion beside your own line and keep whichever is true to you. A skill or number you never
                wrote is dropped before you see it.
              </p>
              <Link href="/resume-tailoring" className={textLink}>How tailoring works</Link>
            </div>
          </div>
          <Demo className="mt-10"><TailorDemo /></Demo>
        </div>
      </section>

      <section id="jobs" aria-labelledby="jobs-title" className={`${block} grid items-center gap-x-16 gap-y-10 lg:grid-cols-2`}>
        <div className="lg:order-2">
          <h2 id="jobs-title" className={h2}>Know where you stand before you apply.</h2>
          <p className={lead}>
            Location, work mode, experience and named skills are compared with your profile. You see what fits and what
            doesn't, with no made-up percentage.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <Link href="/jobs" className={textLink}>Browse jobs</Link>
            <Link href="/market" className={textLink}>See who is hiring</Link>
          </div>
        </div>
        <Demo><EvidenceDemo /></Demo>
      </section>

      <section id="applications" aria-labelledby="applications-title" className="border-t border-border">
        <div className={block}>
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="applications-title" className={h2}>One list from first draft to offer.</h2>
            <p className="type-lead mx-auto mt-4 max-w-[38rem]">
              Each application keeps its stage, dates, notes and the exact CV you sent. Auto Apply can email suitable
              jobs from your own Gmail, within limits you set, and only if you turn it on.
            </p>
            <Link href="/job-application-tracker" className={textLink}>About the tracker</Link>
          </div>
          <Demo className="mx-auto mt-8 max-w-4xl"><TrackerDemo /></Demo>
        </div>
      </section>

      <section aria-label="Interviews and skills" className="border-y border-border bg-muted">
        <div className={`${block} grid gap-x-16 gap-y-16 lg:grid-cols-2`}>
          {[
            {
              id: "interview",
              name: "Practise the answer, not the script.",
              text: "Write your answer, then see what worked and what to add. It is practice feedback, not a prediction.",
              link: { href: "/interview", label: "Practise an interview" },
              demo: <InterviewDemo />,
            },
            {
              id: "career-growth",
              name: "Turn a missing skill into a plan.",
              text: "See which skills your saved jobs keep asking for, then get steps for one of them over 30, 60 and 90 days.",
              link: { href: "/gaps", label: "Find your skill gaps" },
              demo: <PlanDemo />,
            },
          ].map(tool => (
            <div key={tool.id} id={tool.id} className="flex scroll-mt-20 flex-col">
              <h2 className="text-3xl font-medium leading-tight tracking-[-0.03em] text-balance md:text-4xl">{tool.name}</h2>
              <p className="type-lead mt-3">{tool.text}</p>
              <Link href={tool.link.href} className={`mb-6 self-start ${textLink}`}>{tool.link.label}</Link>
              <Demo>{tool.demo}</Demo>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
