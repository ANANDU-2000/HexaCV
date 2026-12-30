/** A review of one CV on its own: named checks first, then what the AI noticed. */
import NamedCheckList from "@/components/NamedCheckList";
import { Block, CvField, Points, TextField, ToolDesk, missing, pickCv, toolError, type CvToolProps } from "@/components/tools/parts";
import { cvChecks } from "@/lib/namedChecks";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

export default function AnalyzerPanel({ resumes, activeResumeId, onSelectResume }: CvToolProps) {
  const [chosen, setChosen] = useState(activeResumeId);
  const cvId = pickCv(chosen, resumes);
  const [role, setRole] = useState("");
  const [result, setResult] = useState<any>(null);
  const analyze = trpc.ai.analyzeResume.useMutation();

  const run = async () => {
    const problem = missing({ cv: cvId });
    if (problem) return void toast.error(problem);
    setResult(null);
    try {
      setResult((await analyze.mutateAsync({ resumeId: cvId, targetRole: role.trim() || undefined })).analysis);
    } catch (err) {
      toast.error(toolError(err, "The review didn't run. Please try again."));
    }
  };

  return (
    <ToolDesk
      title="CV review"
      intro="Find what weakens a CV: missing details, vague lines and sections that are hard to read."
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
          <TextField name="Role you want (optional)" value={role} onChange={setRole} placeholder="Frontend Developer" />
        </>
      }
      action="Review this CV"
      note="Uses 1 credit."
      pending={analyze.isPending}
      pendingText="Reading your CV"
      onRun={run}
      empty="Each check will show here with what was read and what was found. There is no overall score."
      result={
        result && (
          <>
            {result.quality === "degraded" && <p className="mb-6 rounded-lg bg-muted p-4 text-sm">AI notes are unavailable. The checks below do not need them.</p>}
            <NamedCheckList title="What was checked in your CV" checks={cvChecks(result)} />
            {result.recommendations?.length > 0 && (
              <Block title="What to do">
                <ol className="max-w-[70ch] list-decimal space-y-2 pl-5 marker:text-muted-foreground">
                  {result.recommendations.map((rec: any, i: number) => (
                    <li key={i}>
                      {rec.text}
                      {rec.source === "ai" && <span className="text-muted-foreground"> (from AI)</span>}
                    </li>
                  ))}
                </ol>
              </Block>
            )}
            {result.issues?.length > 0 && (
              <Block title="What weakens it">
                <Points items={result.issues} />
              </Block>
            )}
            {result.strengths?.length > 0 && (
              <Block title="What works">
                <Points items={result.strengths} />
              </Block>
            )}
            {(
              [
                ["Summary", result.summaryAnalysis],
                ["Experience", result.experienceAnalysis],
                ["Skills", result.skillsAnalysis],
              ] as const
            ).map(
              ([title, text]) =>
                text && (
                  <Block key={title} title={title}>
                    <p className="max-w-[70ch] leading-relaxed">{text}</p>
                  </Block>
                )
            )}
          </>
        )
      }
    />
  );
}
