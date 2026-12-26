/**
 * The product's own pieces filled with made-up data, so visitors see the real
 * interface. Always labelled as an example: these are not real listings.
 */
import { useState } from "react";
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

function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure className="m-0 rounded-2xl border border-border bg-card p-5 shadow-[0_24px_48px_rgba(28,27,24,0.08)]">
      {children}
      <figcaption className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

export function MatchDemo() {
  return (
    <Frame label="Example with a made-up job. Not a real listing.">
      <p className="font-display text-xl text-foreground">Junior frontend developer</p>
      <p className="text-sm text-muted-foreground">Example company · Hybrid in Bengaluru</p>
      <div className="mt-4">
        <MatchChecks match={MATCH} />
      </div>
      <p className="mt-4 text-sm font-medium">{skillSummary(MATCH)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {MATCH.matched.map(skill => (
          <Chip key={skill} tone="have">
            {skill}
          </Chip>
        ))}
        {MATCH.missing.map(skill => (
          <Chip key={skill} tone="missing">
            {skill}
          </Chip>
        ))}
      </div>
    </Frame>
  );
}

/** The same review card as the application page; the switch really works. */
export function TailorDemo() {
  const [on, setOn] = useState(true);
  const versions = [
    ["Yours", "Made a booking site for the college library using React.", !on],
    ["New", "Built a React booking site for the college library, covering the reservation screens.", on],
  ] as const;
  return (
    <Frame label="Example change. Try the switch.">
      <p className="font-display text-xl">Check the resume changes</p>
      <label className="mt-2 flex min-h-11 items-center justify-between gap-3 text-sm font-medium">
        <span>Project: library booking site</span>
        <span className="flex shrink-0 items-center gap-2 text-xs font-normal text-muted-foreground">
          {on ? "Using new" : "Using yours"}
          <Switch aria-label="Use the new project wording" checked={on} onCheckedChange={setOn} />
        </span>
      </label>
      {versions.map(([name, line, used]) => (
        <div key={name} className={`mt-2 rounded-lg border p-3 text-sm ${used ? "border-primary/40" : "border-border text-muted-foreground"}`}>
          <p className="text-xs font-semibold">{name}</p>
          <p className="mt-1">{line}</p>
        </div>
      ))}
    </Frame>
  );
}

const STAGES: [ApplicationStatus, number][] = [
  ["draft", 2],
  ["ready", 1],
  ["applied", 4],
  ["interview", 1],
];

export function TrackerDemo() {
  return (
    <Frame label="Example tracker with made-up applications.">
      <dl className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-border bg-border">
        {STAGES.map(([status, count]) => (
          <div key={status} className="flex flex-col-reverse items-center bg-card px-1 py-3 text-center">
            <dt className="text-[11px] leading-tight text-muted-foreground">{STATUS_LABEL[status]}</dt>
            <dd className="font-display text-xl">{count}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 divide-y divide-border text-sm">
        <li className="flex items-center justify-between gap-3 py-2.5">
          <span>QA engineer · Example company</span>
          <Chip>Interview</Chip>
        </li>
        <li className="flex items-center justify-between gap-3 py-2.5">
          <span>Data analyst · Sample company</span>
          <span className="text-xs font-semibold text-primary">Follow-up due</span>
        </li>
      </ul>
    </Frame>
  );
}
