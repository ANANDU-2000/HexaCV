/** What a job description really asks for, sorted by kind. */
import NamedCheckList from "@/components/NamedCheckList";
import { Block, Chips, JobField, Points, TextField, ToolDesk, missing, toolError } from "@/components/tools/parts";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { toast } from "sonner";

export default function JDAnalyzerPanel() {
  const [job, setJob] = useState("");
  const [country, setCountry] = useState("");
  const [title, setTitle] = useState("");
  const [result, setResult] = useState<any>(null);
  const analyze = trpc.ai.analyzeJobDescription.useMutation();

  const run = async () => {
    const problem = missing({ job });
    if (problem) return void toast.error(problem);
    setResult(null);
    try {
      const data = await analyze.mutateAsync({
        jobDescription: job.trim(),
        targetCountryCode: country.trim() ? country.trim().toUpperCase().slice(0, 2) : undefined,
        providedJobTitle: title.trim() || undefined,
      });
      setResult(data.analysis);
    } catch (err) {
      toast.error(toolError(err, "The listing couldn't be read. Please try again."));
    }
  };

  return (
    <ToolDesk
      title="Read a job description"
      intro="Pull the real requirements out of a long listing. You don't need a CV for this."
      fields={
        <>
          <JobField value={job} onChange={setJob} rows={12} />
          <TextField name="Job title (optional)" value={title} onChange={setTitle} placeholder="Frontend Developer" />
          <TextField name="Country code (optional)" value={country} onChange={setCountry} placeholder="IN" maxLength={2} hint="Two letters, such as IN, US or AE." />
        </>
      }
      action="Read this job"
      note="Uses 1 credit."
      pending={analyze.isPending}
      pendingText="Reading the job description"
      onRun={run}
      empty="Requirements, skills and anything the listing leaves unclear will show here."
      result={result && <JobResult result={result} />}
    />
  );
}

function JobResult({ result }: { result: any }) {
  const overview = (
    [
      ["Job title", result.jobTitle],
      ["Seniority", result.seniority],
      ["Industry", result.industry],
      ["Domain", result.domain],
      ["Location", result.location],
      ["Work mode", result.workArrangement],
    ] as const
  ).filter(([, value]) => value);
  const chips = (title: string, items?: string[], tone?: "plain" | "missing") =>
    !!items?.length && (
      <Block title={`${title} (${items.length})`}>
        <Chips items={items} tone={tone} />
      </Block>
    );
  const points = (title: string, items?: string[]) =>
    !!items?.length && (
      <Block title={title}>
        <Points items={items} />
      </Block>
    );
  return (
    <>
      {result.quality === "degraded" && <p className="mb-6 rounded-lg bg-muted p-4 text-sm">AI notes are unavailable. The checks do not need them.</p>}
      <NamedCheckList title="What the job description states" checks={result.qualityChecks ?? []} />
      {overview.length > 0 && (
        <Block title="The job">
          <dl className="border-t border-border text-sm">
            {overview.map(([term, value]) => (
              <div key={term} className="flex gap-4 border-b border-border py-2.5">
                <dt className="w-28 shrink-0 text-muted-foreground">{term}</dt>
                <dd className="min-w-0 break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}
      {chips("Required skills", result.requiredSkills)}
      {chips("Preferred skills", result.preferredSkills, "missing")}
      {points("Experience", result.experienceRequirements)}
      {points("Education", result.educationRequirements)}
      {points("Technical requirements", result.technicalRequirements)}
      {chips("Certifications", result.certifications)}
      {points("Responsibilities", result.responsibilities)}
      {points("Important qualifications", result.importantQualifications)}
      {chips("Technologies and tools", result.technologiesFromAi)}
      {chips("Keywords to mirror, where true", result.atsKeywords)}
      {chips("Soft skills", result.softSkills)}
      {points("Missing or unclear", result.missingOrUnclearInformation)}
      {(result.summary || result.analysis) && (
        <Block title="In short">
          <div className="max-w-[70ch] space-y-2 leading-relaxed">
            {result.summary && <p>{result.summary}</p>}
            {result.analysis && <p>{result.analysis}</p>}
          </div>
        </Block>
      )}
    </>
  );
}
