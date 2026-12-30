/**
 * Interactive 3-state product stage (Notion calm mat + Attio ruled inner sheet):
 * 1. Match facts -> 2. Grounded CV diff -> 3. Email queued.
 * Clearly labelled demonstration data (never implies real user stats).
 */
import { useState } from "react";
import { Check, FileDiff, MailCheck, Minus, ShieldCheck } from "lucide-react";

type StepId = "match" | "tailor" | "send";

const TABS: { id: StepId; label: string; short: string; icon: typeof ShieldCheck }[] = [
  { id: "match", label: "Match facts", short: "Match", icon: ShieldCheck },
  { id: "tailor", label: "Grounded CV diff", short: "Diff", icon: FileDiff },
  { id: "send", label: "Email queued", short: "Queue", icon: MailCheck },
];

const SKILLS = [
  { name: "Client reporting", status: "have", source: "Experience · Weekly Excel & MIS dashboards" },
  { name: "SQL basics", status: "have", source: "Project · Sales data cleanup query" },
  { name: "Stakeholder comms", status: "have", source: "Internship · Prepared review decks" },
  { name: "Salesforce", status: "missing", source: "Not on your CV — listed as a gap, never added" },
] as const;

export default function HeroVisual() {
  const [step, setStep] = useState<StepId>("match");

  return (
    <figure className="m-0">
      <div className="rounded-2xl border border-border bg-muted p-2 sm:p-3">
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-stage)]">
          {/* Underline tab bar + context */}
          <div className="flex flex-col justify-between gap-2 border-b border-border px-4 pt-2 sm:flex-row sm:items-center sm:px-6">
            <div role="tablist" aria-label="HexaCV workflow preview" className="flex gap-5 overflow-x-auto">
              {TABS.map(({ id, label, short, icon: Icon }, i) => {
                const active = step === id;
                return (
                  <button
                    key={id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setStep(id)}
                    className={`relative inline-flex shrink-0 items-center gap-1.5 pb-3 pt-2 text-[13px] font-medium transition-colors ${
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? "text-primary" : ""}`} aria-hidden />
                    <span className="hidden sm:inline">
                      0{i + 1} · {label}
                    </span>
                    <span className="sm:hidden">
                      0{i + 1} {short}
                    </span>
                    {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <span className="hidden items-center gap-1.5 pb-1 text-xs font-medium text-[color:var(--success)] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--success)]" aria-hidden />
              Direct ATS · Email verified
            </span>
          </div>

          {/* Role context row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--border-subtle)] bg-card px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">Business Analyst (0–2 yrs)</p>
              <p className="truncate text-xs text-muted-foreground">Example Employer · Bengaluru · Hybrid</p>
            </div>
            <span className="inline-flex items-center rounded-md border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
              Sample preview
            </span>
          </div>

          {/* Interactive step panel */}
          <div className="min-h-[14.5rem] px-4 py-4 sm:px-6 sm:py-5" role="tabpanel" aria-live="polite">
            {step === "match" && (
              <div>
                <p className="text-sm text-foreground">
                  <span className="font-semibold tabular-nums">3 of 4</span> listed skills match your CV.{" "}
                  <span className="text-muted-foreground">No fake percentage score.</span>
                </p>
                <ul className="mt-3 divide-y divide-[color:var(--border-subtle)] border-t border-[color:var(--border-subtle)]">
                  {SKILLS.map(skill => {
                    const missing = skill.status === "missing";
                    return (
                      <li key={skill.name} className="grid grid-cols-[1.25rem_1fr] items-start gap-2.5 py-2.5 text-sm sm:grid-cols-[1.25rem_12rem_1fr]">
                        {missing ? (
                          <Minus className="mt-0.5 h-4 w-4 text-muted-foreground" aria-hidden />
                        ) : (
                          <Check className="mt-0.5 h-4 w-4 text-primary" aria-hidden />
                        )}
                        <span className={missing ? "text-muted-foreground" : "font-medium text-foreground"}>{skill.name}</span>
                        <span className="col-start-2 text-xs text-muted-foreground sm:col-start-3 sm:text-[13px]">{skill.source}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {step === "tailor" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-foreground">Every wording change waits for your approval</p>
                  <span className="rounded-md bg-[#ECFDF3] px-2 py-0.5 text-[11px] font-medium text-[color:var(--success)]">
                    0 invented claims
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-border bg-muted/60 p-3.5 text-sm">
                    <span className="block text-xs font-medium text-muted-foreground">Your original line</span>
                    <p className="mt-1.5 text-muted-foreground">Made Excel reports for the manager every week.</p>
                  </div>
                  <div className="rounded-lg border border-primary/25 bg-[color:var(--highlight-wash)] p-3.5 text-sm">
                    <span className="block text-xs font-medium text-primary">Grounded suggestion</span>
                    <p className="mt-1.5 text-foreground">Built weekly Excel and MIS client reporting dashboards for leadership reviews.</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Unverified skills (like Salesforce) and invented metrics are stripped automatically before you see them.
                </p>
              </div>
            )}

            {step === "send" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-foreground">Queued for your own Gmail — within daily limits</p>
                  <span className="rounded-md bg-[color:var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[color:var(--primary-dark)]">
                    Scheduled · Editable
                  </span>
                </div>
                <dl className="divide-y divide-[color:var(--border-subtle)] rounded-lg border border-border text-xs sm:text-[13px]">
                  <div className="flex gap-3 px-3.5 py-2.5">
                    <dt className="w-20 shrink-0 text-muted-foreground">To</dt>
                    <dd className="min-w-0 font-medium text-foreground">careers@example-company.in <span className="font-normal text-muted-foreground">(listed on hiring page)</span></dd>
                  </div>
                  <div className="flex gap-3 px-3.5 py-2.5">
                    <dt className="w-20 shrink-0 text-muted-foreground">Attached</dt>
                    <dd className="min-w-0 text-foreground">tailored-resume.pdf <span className="text-muted-foreground">(grounded copy)</span></dd>
                  </div>
                  <div className="flex gap-3 px-3.5 py-2.5">
                    <dt className="w-20 shrink-0 text-muted-foreground">Note</dt>
                    <dd className="min-w-0 leading-relaxed text-foreground">
                      &ldquo;Sharing my tailored CV for the Business Analyst opening. In my last internship I built weekly Excel/MIS reporting decks and SQL cleanup scripts…&rdquo;
                    </dd>
                  </div>
                </dl>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[color:var(--success)]">
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    1 send counted only after Gmail accepts
                  </span>
                  <span>Pause or cancel any time</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <figcaption className="mt-2.5 text-center text-xs text-muted-foreground">
        Interactive demonstration with sample data. Not a real person, company or job listing.
      </figcaption>
    </figure>
  );
}
