/**
 * The product's idea in one picture: choose a skill a listing names and see the
 * resume line that backs it. Made-up data, labelled as such.
 */
import { useState, type CSSProperties } from "react";
import { Check, MessageCircle, Minus } from "lucide-react";

const SKILLS = ["React", "JavaScript", "SQL", "Docker"] as const;
type Skill = (typeof SKILLS)[number];

const LINES: { heading: string; text: string; skills: Skill[] }[] = [
  { heading: "Skills", text: "JavaScript, React, SQL, HTML, CSS, Git", skills: ["React", "JavaScript", "SQL"] },
  { heading: "Experience", text: "Built React pages for a customer help centre", skills: ["React"] },
  { heading: "Experience", text: "Wrote SQL queries for the weekly reports", skills: ["SQL"] },
  { heading: "Project", text: "Library booking site in JavaScript", skills: ["JavaScript"] },
];

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default function HeroVisual() {
  const [skill, setSkill] = useState<Skill>("React");
  const found = LINES.some(line => line.skills.includes(skill));
  return (
    <figure className="m-0">
      <div className="relative">
        <div className="rise-in rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-float)] sm:mr-16 sm:p-7 sm:pb-12" style={delay(150)}>
          <p className="font-display text-xl font-semibold">Sample Candidate</p>
          <p className="text-sm text-muted-foreground">Junior frontend developer, Bengaluru</p>
          <ul className="mt-4 space-y-2.5">
            {LINES.map(line => {
              const lit = line.skills.includes(skill);
              return (
                <li
                  key={line.text}
                  className={`rounded-lg border-l-4 px-3 py-2 text-sm transition-colors duration-300 ${lit ? "border-accent bg-accent/10" : "border-border"}`}
                >
                  <span className="block text-xs font-semibold text-muted-foreground">{line.heading}</span>
                  {line.text}
                  {lit && <span className="sr-only"> (mentions {skill})</span>}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rise-in relative mt-4 sm:-mt-7 sm:ml-auto sm:w-[25rem]" style={delay(350)}>
          <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-float)]">
            <p className="font-semibold">Frontend developer</p>
            <p className="text-xs text-muted-foreground">Example company, hybrid</p>
            <p className="mt-2 text-sm">You list 3 of 4 skills. Choose one:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SKILLS.map(name => {
                const Icon = name === "Docker" ? Minus : Check;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={skill === name}
                    onClick={() => setSkill(name)}
                    onMouseEnter={() => setSkill(name)}
                    className={`inline-flex min-h-11 items-center gap-1 rounded-full border px-3 text-sm font-medium transition-colors ${
                      skill === name ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"
                    } ${name === "Docker" ? "border-dashed" : ""}`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {name}
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
              {found ? `${skill} is backed by the highlighted lines.` : `${skill} isn't on the resume. It is listed as a gap, not added.`}
            </p>
          </div>
        </div>

        <div className="rise-in absolute -right-1 -top-6 hidden max-w-[15rem] lg:block" style={delay(550)}>
          <div className="bob flex gap-2 rounded-2xl rounded-br-sm bg-primary p-3 text-xs text-primary-foreground shadow-[var(--shadow-float)]" style={delay(-3000)}>
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
            <p>This listing names Docker. Want a 30-day plan to learn the basics?</p>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-muted-foreground">Demonstration data. Not a real person or job.</figcaption>
    </figure>
  );
}
