/** The six tools as alternating rows: what it does, beside the real piece of interface that does it. */
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Link } from "wouter";
import { AssistantDemo, EvidenceDemo, InterviewDemo, PlanDemo, TailorDemo, TrackerDemo } from "./demos";
import ScrollReveal from "./ScrollReveal";
import { h2, lead, textLink, wrap } from "./styles";

type Tool = {
  id: string;
  title: string;
  text: string;
  points: string[];
  link: { href: string; label: string };
  demo: ReactNode;
};

const TOOLS: Tool[] = [
  {
    id: "job-matching",
    title: "Know where you stand before you apply",
    text: "Location, work mode, experience and named skills are compared with your profile. You see the evidence, never a made-up percentage.",
    points: ["Good fit, some gaps, or more information needed", "Unknown requirements stay marked as unknown", "Every listing links to its original page"],
    link: { href: "/jobs", label: "Browse jobs" },
    demo: <EvidenceDemo />,
  },
  {
    id: "resume",
    title: "Better wording, the same facts",
    text: "Each suggestion sits beside your own line. Keep whichever is true to you, and dismiss the rest.",
    points: ["Skills and numbers you never wrote are dropped", "Your original CV stays as it was", "Download as PDF or Word"],
    link: { href: "/resume-tailoring", label: "How tailoring works" },
    demo: <TailorDemo />,
  },
  {
    id: "applications",
    title: "One list from first draft to offer",
    text: "Each application keeps its stage, dates, notes and the CV you used, so you know what to do next.",
    points: ["Auto Apply emails suitable jobs from your own Gmail, only if you turn it on", "Applications on company websites are always yours to submit", "Follow-up dates appear on your home screen"],
    link: { href: "/job-application-tracker", label: "About the tracker" },
    demo: <TrackerDemo />,
  },
  {
    id: "assistant",
    title: "Ask, and get an answer about you",
    text: "The assistant reads your profile, your CV and the listings on HexaCV before it answers.",
    points: ["Job cards come from real listings, with their source", "It says when it doesn't know"],
    link: { href: "/assistant", label: "Open the assistant" },
    demo: <AssistantDemo />,
  },
  {
    id: "interview",
    title: "Practise the answer, not the script",
    text: "Take one question at a time, write your answer, then see what worked and what to add.",
    points: ["Technical, HR and behavioural questions", "Practice feedback, not a prediction"],
    link: { href: "/interview", label: "Practise an interview" },
    demo: <InterviewDemo />,
  },
  {
    id: "career-growth",
    title: "Turn a missing skill into a plan",
    text: "See which skills your saved jobs keep asking for, then get steps for one of them over 30, 60 and 90 days.",
    points: ["Gaps come from jobs you chose", "Tick off each step as you finish it"],
    link: { href: "/gaps", label: "Find your skill gaps" },
    demo: <PlanDemo />,
  },
];

export default function ToolSections() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-16 bg-background pb-8 md:pb-12">
      <div className={`${wrap} pt-16 md:pt-24`}>
        <h2 id="features-title" className={h2}>One workspace for the whole search</h2>
        <p className={lead}>Try the panels below. They are the app's own interface, filled with example data.</p>
      </div>
      {TOOLS.map((tool, i) => {
        const flip = i % 2 === 1;
        return (
          <div key={tool.id} id={tool.id} className={`${wrap} grid scroll-mt-16 items-center gap-x-16 gap-y-8 py-10 md:py-12 lg:grid-cols-2`}>
            <div className={flip ? "lg:order-2" : ""}>
              <h3 className="text-[1.625rem] font-bold leading-tight tracking-[-0.025em] text-balance md:text-[2rem]">{tool.title}</h3>
              <p className="type-lead mt-3 max-w-[52ch]">{tool.text}</p>
              <ul className="mt-5 list-none space-y-2.5 text-base">
                {tool.points.map(point => (
                  <li key={point} className="flex items-start gap-2.5">
                    <Check className="mt-1 size-4 shrink-0 text-primary" strokeWidth={2.5} aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>
              <Link href={tool.link.href} className={`mt-4 ${textLink}`}>{tool.link.label}</Link>
            </div>
            <ScrollReveal className="min-w-0">
              <figure className={`m-0 rounded-3xl p-3 sm:p-8 ${flip ? "bg-muted" : "bg-primary-soft"}`}>
                <div className="rounded-2xl border border-border bg-card p-5 shadow-float sm:p-6">{tool.demo}</div>
                <figcaption className="mt-3 text-center text-[13px] text-muted-foreground">Example data</figcaption>
              </figure>
            </ScrollReveal>
          </div>
        );
      })}
    </section>
  );
}
