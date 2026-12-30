/** Which of a job's keywords a CV has. A reading of two texts, not an employer's score. */
import { Block, Chips, CvField, JobField, ToolDesk, missing, pickCv, toolError, type CvToolProps } from "@/components/tools/parts";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

export default function ATSScanner({ resumes, activeResumeId, onSelectResume }: CvToolProps) {
  const [chosen, setChosen] = useState(activeResumeId);
  const cvId = pickCv(chosen, resumes);
  const [job, setJob] = useState("");
  const [result, setResult] = useState<{ matched: string[]; missing: string[] } | null>(null);
  const check = trpc.ai.calculateScore.useMutation();

  const run = async () => {
    const problem = missing({ cv: cvId, job });
    if (problem) return void toast.error(problem);
    setResult(null);
    try {
      const selected = resumes.find(r => r.id === cvId)!;
      const found = await check.mutateAsync({
        resumeContent: typeof selected.content === "string" ? selected.content : JSON.stringify(selected),
        jobDescription: job,
      });
      setResult({ matched: found.matchedKeywords || [], missing: found.missingKeywords || [] });
    } catch (err: any) {
      // A failed check shows nothing: there is no result to guess at.
      const code = err?.data?.code;
      toast.error(code === "UNAUTHORIZED" || code === "PAYMENT_REQUIRED" ? toolError(err, "") : "The check didn't run. Please try again.");
    }
  };

  const total = result ? result.matched.length + result.missing.length : 0;
  return (
    <ToolDesk
      title="ATS check"
      intro="See which of a job's keywords your CV has, before an employer's software looks for them."
      fields={
        <>
          <CvField
            resumes={resumes}
            value={cvId}
            onChange={id => {
              setChosen(id);
              onSelectResume(id);
            }}
          />
          <JobField value={job} onChange={setJob} />
        </>
      }
      action="Check this CV"
      note="You need a credit to run this, but it doesn't use one."
      pending={check.isPending}
      pendingText="Reading the job and your CV"
      onRun={run}
      empty="The keywords found in your CV, and the ones missing from it, will show here."
      result={
        result && (
          <>
            <div className="pb-6">
              <h2 className="type-title">
                {result.matched.length} of {total} keywords are in your CV
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">An AI reading of this job description, not an employer's score.</p>
            </div>
            <Block title={`In your CV (${result.matched.length})`}>
              {result.matched.length ? <Chips items={result.matched} tone="have" /> : <p className="text-muted-foreground">None of them were found.</p>}
            </Block>
            <Block title={`Not in your CV (${result.missing.length})`}>
              {result.missing.length > 0 && <Chips items={result.missing} tone="missing" />}
              <p className={result.missing.length ? "mt-3" : ""}>
                {result.missing.length
                  ? "Add a missing keyword only if it is true for you, ideally in the project or job where you used it."
                  : "No keywords from this description were reported missing."}
              </p>
            </Block>
          </>
        )
      }
    />
  );
}
