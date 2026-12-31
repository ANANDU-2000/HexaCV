/** Better wording for one job, from what the CV already says. Nothing is changed for the person. */
import NamedCheckList from "@/components/NamedCheckList";
import { ToggleChip } from "@/components/jobs/parts";
import { Block, Chips, CvField, JobField, Points, ResultNotes, TextField, ToolDesk, missing, pickCv, toolError, type CvToolProps } from "@/components/tools/parts";
import { sectionChecks } from "@/lib/namedChecks";
import { toggleSection, type OptimizerSection } from "@/lib/optimizerSections";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { AlertCircle, CheckCircle2, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const SECTIONS: Array<[OptimizerSection, string]> = [
  ["all", "Whole CV"],
  ["summary", "Summary"],
  ["experience", "Experience"],
  ["projects", "Projects"],
  ["skills", "Skills"],
  ["education", "Education"],
];

const PRIORITY = {
  high: { label: "Do first", variant: "danger" },
  medium: { label: "Worth doing", variant: "warning" },
  low: { label: "If you have time", variant: "neutral" },
} as const;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Couldn't copy. Select the text and copy it.");
  }
}

export default function ResumeOptimizerPanel({ resumes, activeResumeId, onSelectResume }: CvToolProps) {
  const cvId = pickCv(activeResumeId, resumes);
  const [job, setJob] = useState("");
  const [country, setCountry] = useState("");
  const [title, setTitle] = useState("");
  const [sections, setSections] = useState<OptimizerSection[]>(["all"]);
  const [result, setResult] = useState<any>(null);
  const improve = trpc.ai.optimizeResume.useMutation();

  const run = async () => {
    const problem = missing({ cv: cvId, job });
    if (problem) return void toast.error(problem);
    setResult(null);
    try {
      const data = await improve.mutateAsync({
        resumeId: cvId,
        jobDescription: job.trim(),
        targetCountryCode: country.trim() ? country.trim().toUpperCase().slice(0, 2) : undefined,
        providedJobTitle: title.trim() || undefined,
        sections: sections.includes("all") ? undefined : sections,
      });
      setResult(data.result);
    } catch (err) {
      toast.error(toolError(err, "The suggestions didn't arrive. Please try again."));
    }
  };

  return (
    <ToolDesk
      title="Improve a CV for a job"
      intro="Better wording for this job, using only what your CV already says. You choose what to copy across."
      fields={
        <>
          <CvField
            resumes={resumes}
            value={cvId}
            onChange={id => {
              setResult(null); // it was about the other CV
              onSelectResume(id);
            }}
          />
          <JobField value={job} onChange={setJob} />
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">What to work on</legend>
            <div className="flex flex-wrap gap-2">
              {SECTIONS.map(([value, label]) => (
                <ToggleChip key={value} pressed={sections.includes(value)} onClick={() => setSections(now => toggleSection(now, value))}>
                  {label}
                </ToggleChip>
              ))}
            </div>
          </fieldset>
          <TextField name="Job title (optional)" value={title} onChange={setTitle} placeholder="Frontend Developer" />
          <TextField name="Country code (optional)" value={country} onChange={setCountry} placeholder="IN" maxLength={2} hint="Two letters, such as IN, US or AE." />
        </>
      }
      action="Suggest improvements"
      note="Uses 1 credit."
      pending={improve.isPending}
      pendingText="Comparing each section with the job"
      onRun={run}
      empty="Suggested wording will show here beside what you have now, with the reason for each change."
      result={result && <Suggestions result={result} />}
    />
  );
}

function Suggestions({ result }: { result: any }) {
  return (
    <>
      <ResultNotes result={result} degraded="AI suggestions are unavailable. The checks do not need them." />
      {result.summary && <p className="mb-6 max-w-[70ch] text-lg leading-relaxed">{result.summary}</p>}

      {result.safeRewrites?.length > 0 && (
        <Block title={`Suggested wording (${result.safeRewrites.length})`}>
          <ul className="divide-y divide-border">
            {result.safeRewrites.map((rewrite: any, i: number) => (
              <li key={rewrite.id || i} className="py-5 first:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{rewrite.issue}</h3>
                  {rewrite.section && <Badge variant="neutral" className="capitalize">{rewrite.section}</Badge>}
                  {rewrite.safeToApply ? (
                    <Badge variant="success">
                      <CheckCircle2 aria-hidden /> Uses only your facts
                    </Badge>
                  ) : (
                    <Badge variant="warning">
                      <AlertCircle aria-hidden /> Needs a detail from you
                    </Badge>
                  )}
                </div>
                <dl className="mt-3 grid gap-px overflow-hidden rounded-xl border border-border bg-border text-sm sm:grid-cols-2">
                  <div className="bg-card p-4">
                    <dt className="font-medium text-muted-foreground">Your line now</dt>
                    <dd className="mt-1.5 break-words leading-relaxed">{rewrite.currentText}</dd>
                  </div>
                  {rewrite.suggestedText && (
                    <div className="bg-highlight-wash p-4">
                      <dt className="font-medium text-primary-dark">Suggested</dt>
                      <dd className="mt-1.5 break-words leading-relaxed">{rewrite.suggestedText}</dd>
                    </div>
                  )}
                </dl>
                {rewrite.why && <p className="mt-3 max-w-[70ch] text-sm text-muted-foreground">Why: {rewrite.why}</p>}
                {rewrite.jdAlignment && <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">In the job: {rewrite.jdAlignment}</p>}
                <Button type="button" variant="outline" className="mt-3 h-11" onClick={() => copy(rewrite.suggestedText || rewrite.currentText)}>
                  <Copy className="size-4" aria-hidden /> {rewrite.suggestedText ? "Copy suggested text" : "Copy text"}
                </Button>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <div className="border-t border-border pt-6">
        <NamedCheckList title="Section by section" checks={sectionChecks(result.sectionFindings ?? [])} />
      </div>

      {result.missingRequirements?.length > 0 && (
        <Block title={`Asked for, not in your CV (${result.missingRequirements.length})`}>
          <Chips items={result.missingRequirements} tone="missing" />
        </Block>
      )}

      {result.recommendations?.length > 0 && (
        <Block title="What to do">
          <ul className="divide-y divide-border">
            {result.recommendations.slice(0, 24).map((rec: any, i: number) => {
              const priority = PRIORITY[rec.priority as keyof typeof PRIORITY] ?? PRIORITY.medium;
              return (
                <li key={i} className="py-3 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <h3 className="font-medium">{rec.issue}</h3>
                    <Badge variant={priority.variant}>{priority.label}</Badge>
                  </div>
                  {[rec.reason, rec.relatedRequirement && `In the job: ${rec.relatedRequirement}`, rec.expectedBenefit].filter(Boolean).map((line: string) => (
                    <p key={line} className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
                      {line}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
        </Block>
      )}

      {result.keywordOpportunities?.length > 0 && (
        <Block title="Keywords to use, where true">
          <ul className="divide-y divide-border">
            {result.keywordOpportunities.map((k: any, i: number) => (
              <li key={i} className="py-3 first:pt-0">
                <p>
                  <span className="font-medium">{k.keyword}</span>{" "}
                  <span className="text-sm text-muted-foreground">
                    ({k.required ? "required" : "preferred"}, {k.foundInResume ? "in your CV" : "not in your CV"})
                  </span>
                </p>
                {k.note && <p className="mt-0.5 max-w-[70ch] text-sm text-muted-foreground">{k.note}</p>}
                {k.question && <p className="mt-0.5 max-w-[70ch] text-sm text-muted-foreground">Ask yourself: {k.question}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {result.userQuestions?.length > 0 && (
        <Block title="Questions to ask yourself">
          <Points
            items={result.userQuestions.map((q: any) => (
              <>
                {q.question}
                {q.relatedRequirement && <span className="block text-sm text-muted-foreground">About: {q.relatedRequirement}</span>}
              </>
            ))}
          />
        </Block>
      )}

      {result.strengths?.length > 0 && (
        <Block title="What works">
          <Points items={result.strengths} />
        </Block>
      )}
      {result.warnings?.length > 0 && (
        <Block title="Be careful with">
          <Points items={result.warnings} />
        </Block>
      )}
    </>
  );
}
