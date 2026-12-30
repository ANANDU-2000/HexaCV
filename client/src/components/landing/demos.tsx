/**
 * The product's own pieces filled with made-up data, so visitors see the real
 * interface. Always labelled as an example.
 */
import { useState } from "react";
import { Check, Circle, Minus } from "lucide-react";
import { Chip, MatchChecks, skillSummary } from "@/components/jobs/parts";
import { STATUS_LABEL, type ApplicationStatus } from "@shared/applications";
import type { JobMatch } from "@shared/jobs";
import { Switch } from "@/shared/ui/switch";

const MATCH: JobMatch = {
  checks: [
    { label: "Location", status: "meets", detail: "In Bengaluru" },
    { label: "Work mode", status: "meets", detail: "Listed as hybrid" },
    { label: "Experience", status: "differs", detail: "Asks for 2+ years, you have 1" },
  ],
  matched: ["JavaScript", "React", "SQL"],
  missing: ["Docker"],
};

export function MatchDemo() {
  return (
    <div>
      <p className="font-display text-xl">Junior frontend developer</p>
      <p className="text-sm text-muted-foreground">Example company, hybrid in Bengaluru</p>
      <div className="mt-4">
        <MatchChecks match={MATCH} />
      </div>
      <p className="mt-4 text-sm font-medium">{skillSummary(MATCH)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {MATCH.matched.map(skill => (
          <Chip key={skill} tone="have">{skill}</Chip>
        ))}
        {MATCH.missing.map(skill => (
          <Chip key={skill} tone="missing">{skill}</Chip>
        ))}
      </div>
    </div>
  );
}

/** The same kind of review as the application page; the switch really works. */
export function TailorDemo() {
  const [on, setOn] = useState(true);
  const versions = [
    ["Yours", "Made a booking site for the college library using React.", !on],
    ["New", "Built a React booking site for the college library, covering the reservation screens.", on],
  ] as const;
  return (
    <div>
      <p className="font-display text-xl">Check the resume changes</p>
      <label className="mt-2 flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
        <span>Project: library booking site</span>
        <span className="flex shrink-0 items-center gap-2 text-xs font-normal text-muted-foreground">
          {on ? "Using new" : "Using yours"}
          <Switch aria-label="Use the new project wording" checked={on} onCheckedChange={setOn} />
        </span>
      </label>
      {versions.map(([name, text, used]) => (
        <p key={name} className={`mt-2 rounded-lg border p-3 text-sm ${used ? "border-primary bg-primary/5" : "border-border text-muted-foreground"}`}>
          <span className="block text-xs font-semibold">{name}{used ? " (in your resume)" : ""}</span>
          {text}
        </p>
      ))}
    </div>
  );
}

export function AssistantDemo() {
  return (
    <ul className="space-y-3 text-sm">
      <li className="ml-8 rounded-xl bg-muted p-3">
        <span className="block text-xs font-semibold">You</span>
        Which role should I aim for?
      </li>
      <li className="mr-8 rounded-xl border border-border p-3">
        <span className="block text-xs font-semibold">Assistant</span>
        Your React project and help-centre work fit junior frontend roles. Docker is named in one listing you saved and is not on your profile yet.
        <span className="mt-2 block rounded-lg border border-border p-2">
          <span className="font-medium">Junior frontend developer</span>
          <span className="block text-muted-foreground">Example company, Bengaluru</span>
        </span>
      </li>
    </ul>
  );
}

const TRACKED: [string, string, ApplicationStatus, string][] = [
  ["Frontend developer", "Example company", "interview", "Interview Tuesday, 11:00"],
  ["Data analyst", "Sample labs", "applied", "Follow up in 2 days"],
  ["QA engineer", "Demo systems", "draft", "Cover letter started"],
];

export function TrackerDemo() {
  return (
    <ul className="divide-y divide-border">
      {TRACKED.map(([title, company, status, next]) => (
        <li key={title} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="font-semibold">{title}</p>
            <p className="text-sm text-muted-foreground">{company}</p>
            <p className="text-xs text-muted-foreground">{next}</p>
          </div>
          <Chip>{STATUS_LABEL[status]}</Chip>
        </li>
      ))}
    </ul>
  );
}

const DEMO_SKILLS = ["React", "JavaScript", "SQL", "Docker"] as const;
type DemoSkill = (typeof DEMO_SKILLS)[number];
const DEMO_LINES: { heading: string; text: string; skills: DemoSkill[] }[] = [
  { heading: "Experience", text: "Built React pages for a customer help centre", skills: ["React"] },
  { heading: "Experience", text: "Wrote SQL queries for the weekly reports", skills: ["SQL"] },
  { heading: "Project", text: "Library booking site in JavaScript and React", skills: ["JavaScript", "React"] },
];

export function EvidenceDemo() {
  const [skill, setSkill] = useState<DemoSkill>("SQL");
  const found = DEMO_LINES.some(line => line.skills.includes(skill));
  return (
    <div>
      <p className="font-semibold">This listing asks for four skills. Choose one.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {DEMO_SKILLS.map(name => {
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
        {DEMO_LINES.map(line => {
          const lit = line.skills.includes(skill);
          return (
            <li key={line.text} className={`px-3 py-3 text-sm transition-colors ${lit ? "bg-primary/5" : ""}`}>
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

const DEMO_PLAN = [
  { day: 30, task: "Learn containers: images, files and ports", done: true },
  { day: 60, task: "Put your booking site in a container", done: false },
  { day: 90, task: "Explain your setup in a practice interview", done: false },
];

export function PlanDemo() {
  return (
    <div className="text-sm">
      <p className="text-base font-semibold">A plan for one missing skill: Docker</p>
      <ol className="mt-4 list-none divide-y divide-border border-y border-border">
        {DEMO_PLAN.map(step => {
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
