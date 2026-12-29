import { Link } from "wouter";
import { CheckCircle2, Circle } from "lucide-react";
import { Button } from "@/shared/ui/button";
import ScrollReveal from "./ScrollReveal";
import { block, h2, press } from "./styles";

const HIGHLIGHTS = [
  "Career development",
  "Skill gap identification",
  "Learning roadmaps built from your gaps",
  "Interview preparation",
  "Job discovery",
  "Application organisation",
];

const PLAN = [
  { day: 30, task: "Learn containers: images, files and ports", done: true },
  { day: 60, task: "Put your booking site in a container", done: false },
  { day: 90, task: "Explain your setup in a practice interview", done: false },
];

export default function CareerGrowthSection() {
  return (
    <section id="career-growth" aria-labelledby="growth-title" className="bg-[#000000] text-[#F5F5F7]">
      <div className={`${block} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
        <div>
          <h2 id="growth-title" className={h2}>More than a resume. A complete career toolkit.</h2>
          <ul className="mt-6 grid list-none gap-x-6 gap-y-3 p-0 sm:grid-cols-2">
            {HIGHLIGHTS.map(item => (
              <li key={item} className="border-l-2 border-[#6CB6FF] pl-3 text-sm">{item}</li>
            ))}
          </ul>
          <Button asChild variant="accent" className={`mt-8 h-12 px-6 text-base ${press}`}>
            <Link href="/gaps">Explore the career tools</Link>
          </Button>
        </div>
        <ScrollReveal>
          <figure className="m-0 rounded-3xl border border-white/15 bg-white/5 p-6">
            <p className="font-display text-xl font-semibold">A plan for one missing skill: Docker</p>
            <ol className="mt-5 list-none space-y-3 p-0">
              {PLAN.map(step => {
                const Icon = step.done ? CheckCircle2 : Circle;
                return (
                  <li key={step.day} className="flex gap-3 rounded-2xl bg-white/10 p-4 text-sm">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#6CB6FF]" aria-hidden />
                    <span>
                      <span className="block font-semibold">By day {step.day}{step.done ? " (done)" : ""}</span>
                      {step.task}
                    </span>
                  </li>
                );
              })}
            </ol>
            <figcaption className="mt-4 text-xs text-[#D2D2D7]">Example plan. Yours is written from your own gaps.</figcaption>
          </figure>
        </ScrollReveal>
      </div>
    </section>
  );
}
