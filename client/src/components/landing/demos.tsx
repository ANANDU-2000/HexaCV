/**
 * The product's own pieces filled with made-up data, so visitors see the real
 * interface. Always labelled as an example.
 */
import { useState } from "react";
import { Check, Circle, Minus } from "lucide-react";
import { Chip } from "@/components/jobs/parts";
import { STATUS_LABEL, type ApplicationStatus } from "@shared/applications";
import { Switch } from "@/shared/ui/switch";

/** The same kind of review as the application page; the switch really works. */
export function TailorDemo() {
  const [on, setOn] = useState(true);
  const versions = [
    ["Yours", "Made a booking site for the college library using React.", !on],
    ["Suggested", "Built a React booking site for the college library, covering the reservation screens.", on],
  ] as const;
  return (
    <div>
      <label className="flex min-h-11 items-center justify-between gap-3 border-b border-border pb-4 font-semibold">
        Project: library booking site
        <span className="flex shrink-0 items-center gap-3 text-sm font-normal text-muted-foreground">
          {on ? "Using suggested" : "Using yours"}
          <Switch aria-label="Use the suggested wording" checked={on} onCheckedChange={setOn} />
        </span>
      </label>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {versions.map(([name, text, used]) => (
          <div key={name} className={`rounded-lg border p-4 transition-colors ${used ? "border-primary bg-accent-soft" : "border-border"}`}>
            <p className="flex items-center justify-between text-sm font-semibold">
              {name}
              {used && <span className="inline-flex items-center gap-1 text-accent-ink"><Check className="size-4" aria-hidden />In your CV</span>}
            </p>
            <p className="mt-2 text-base">{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

const SKILLS = ["React", "JavaScript", "SQL", "Docker"] as const;
type Skill = (typeof SKILLS)[number];
const LINES: { heading: string; text: string; skills: Skill[] }[] = [
  { heading: "Experience", text: "Built React pages for a customer help centre", skills: ["React"] },
  { heading: "Experience", text: "Wrote SQL queries for the weekly reports", skills: ["SQL"] },
  { heading: "Project", text: "Library booking site in JavaScript and React", skills: ["JavaScript", "React"] },
];

/** Choose a skill a listing names and see the CV line that backs it, or that none does. */
export function EvidenceDemo() {
  const [skill, setSkill] = useState<Skill>("SQL");
  const found = LINES.some(line => line.skills.includes(skill));
  return (
    <div>
      <p className="font-semibold">This listing asks for four skills. Choose one.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {SKILLS.map(name => {
          const Icon = name === "Docker" ? Minus : Check;
          return (
            <button
              key={name}
              type="button"
              aria-pressed={skill === name}
              onClick={() => setSkill(name)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
                skill === name ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
              }`}
            >
              <Icon className="size-4" aria-hidden />
              {name}
            </button>
          );
        })}
      </div>
      <ul className="mt-5 list-none divide-y divide-border border-y border-border">
        {LINES.map(line => {
          const lit = line.skills.includes(skill);
          return (
            <li key={line.text} className={`px-3 py-3 text-sm transition-colors ${lit ? "bg-accent-soft" : ""}`}>
              <span className="block text-muted-foreground">{line.heading}</span>
              <span className={lit ? "font-semibold" : ""}>{line.text}</span>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="mt-4 text-sm text-muted-foreground">
        {found ? `Your CV backs ${skill} with the marked lines.` : `${skill} isn't on the CV. HexaCV lists it as a gap and doesn't add it.`}
      </p>
    </div>
  );
}

const TRACKED: [string, string, ApplicationStatus, string][] = [
  ["Frontend developer", "Example company", "interview", "Interview Tuesday, 11:00"],
  ["Data analyst", "Sample labs", "applied", "Follow up in 2 days"],
  ["QA engineer", "Demo systems", "draft", "Cover letter started"],
];

export function TrackerDemo() {
  return (
    <ul className="list-none divide-y divide-border border-y border-border">
      {TRACKED.map(([role, company, status, next]) => (
        <li key={role} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3 text-sm sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto]">
          <span>
            <span className="block font-semibold">{role}</span>
            <span className="text-muted-foreground">{company}</span>
          </span>
          <span className="row-start-2 text-muted-foreground sm:row-start-auto">{next}</span>
          <span className="justify-self-end"><Chip>{STATUS_LABEL[status]}</Chip></span>
        </li>
      ))}
    </ul>
  );
}

export function InterviewDemo() {
  return (
    <div className="text-sm">
      <p className="text-base font-semibold">Tell me about a bug you found hard to fix.</p>
      <p className="mt-3 rounded-lg bg-muted p-4">
        The booking page saved the wrong date for some students. I compared their settings, found it was a time zone
        problem and stored dates without the time.
      </p>
      <dl className="mt-4 divide-y divide-border border-y border-border">
        {[
          ["Worked well", "You name the cause and what you changed."],
          ["Try next time", "Say how you checked that it stayed fixed."],
        ].map(([term, text]) => (
          <div key={term} className="grid gap-x-4 py-3 sm:grid-cols-[8rem_1fr]">
            <dt className="font-semibold">{term}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const PLAN = [
  { day: 30, task: "Learn containers: images, files and ports", done: true },
  { day: 60, task: "Put your booking site in a container", done: false },
  { day: 90, task: "Explain your setup in a practice interview", done: false },
];

export function PlanDemo() {
  return (
    <div className="text-sm">
      <p className="text-base font-semibold">A plan for one missing skill: Docker</p>
      <ol className="mt-4 list-none divide-y divide-border border-y border-border">
        {PLAN.map(step => {
          const Icon = step.done ? Check : Circle;
          return (
            <li key={step.day} className="flex gap-3 py-3.5">
              <Icon className={`mt-0.5 size-4 shrink-0 ${step.done ? "text-success" : "text-muted-foreground"}`} aria-hidden />
              <span>
                <span className="block font-semibold">By day {step.day}{step.done ? ", done" : ""}</span>
                <span className="text-muted-foreground">{step.task}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
