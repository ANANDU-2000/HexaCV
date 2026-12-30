/** One CV against one job, requirement by requirement, with the line that shows it. */
import NamedCheckList from "@/components/NamedCheckList";
import { Block, Chips, CvField, Found, JobField, Points, ResultNotes, TextField, ToolDesk, missing, pickCv, toolError, type CvToolProps } from "@/components/tools/parts";
import { matchChecks } from "@/lib/namedChecks";
import { trpc } from "@/lib/trpc";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

export default function ResumeJobMatcherPanel({ resumes, activeResumeId, onSelectResume }: CvToolProps) {
  const [chosen, setChosen] = useState(activeResumeId);
  const cvId = pickCv(chosen, resumes);
  const [job, setJob] = useState("");
  const [country, setCountry] = useState("");
  const [title, setTitle] = useState("");
  const [result, setResult] = useState<any>(null);
  const match = trpc.ai.matchResumeToJob.useMutation();

  const run = async () => {
    const problem = missing({ cv: cvId, job });
    if (problem) return void toast.error(problem);
    setResult(null);
    try {
      const data = await match.mutateAsync({
        resumeId: cvId,
        jobDescription: job.trim(),
        targetCountryCode: country.trim() ? country.trim().toUpperCase().slice(0, 2) : undefined,
        providedJobTitle: title.trim() || undefined,
      });
      setResult(data.match);
    } catch (err) {
      toast.error(toolError(err, "The comparison didn't run. Please try again."));
    }
  };

  return (
    <ToolDesk
      title="Match a CV to a job"
      intro="See which requirements your CV shows, with the line that shows each one, and which it doesn't."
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
          <TextField name="Job title (optional)" value={title} onChange={setTitle} placeholder="Frontend Developer" />
          <TextField name="Country code (optional)" value={country} onChange={setCountry} placeholder="IN" maxLength={2} hint="Two letters, such as IN, US or AE." />
        </>
      }
      action="Compare"
      note="Uses 1 credit."
      pending={match.isPending}
      pendingText="Comparing your CV with the job"
      onRun={run}
      empty="Each requirement will show here, with the line in your CV that shows it or a note that there is none."
      result={result && <MatchResult result={result} />}
    />
  );
}

const MOST = 40;

function Evidence({ lines }: { lines?: string[] }) {
  if (!lines?.length) return <p className="mt-1 text-sm text-muted-foreground">No line in your CV shows this.</p>;
  return (
    <>
      {lines.slice(0, 2).map((line, i) => (
        <p key={i} className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
          Your CV: “{line}”
        </p>
      ))}
    </>
  );
}

/** What is asked, whether it was found, and the evidence. */
function Asked({ name, status, note, evidence }: { name: ReactNode; status: string; note?: string; evidence?: string[] }) {
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 font-medium">{name}</span>
        <Found status={status} />
      </div>
      {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      <Evidence lines={evidence} />
    </li>
  );
}

const rows = "divide-y divide-border";

/** Experience, education and certifications come in the same shape. */
function Single({ title, m, extra }: { title: string; m: any; extra?: string }) {
  if (!m) return null;
  return (
    <Block title={title}>
      <Found status={m.status} />
      {m.jdRequirement?.length > 0 && <p className="mt-2">The job asks for: {m.jdRequirement.join("; ")}</p>}
      {extra && <p className="mt-1">{extra}</p>}
      {m.evidence?.length > 0 && <Evidence lines={m.evidence} />}
      {m.notes && <p className="mt-1 text-sm text-muted-foreground">{m.notes}</p>}
    </Block>
  );
}

function SkillGroup({ title, items, tone }: { title: string; items?: string[]; tone: "have" | "missing" }) {
  if (!items?.length) return null;
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">{title}</h3>
      <Chips items={items} tone={tone} />
    </div>
  );
}

function MatchResult({ result }: { result: any }) {
  const asked = result.requirementMatches ?? [];
  const years = result.experienceMatch;
  return (
    <>
      <ResultNotes result={result} degraded="AI notes are unavailable. The checks do not need them." />
      <NamedCheckList title="What was compared" checks={matchChecks(result)} />

      {asked.length > 0 && (
        <Block title="Requirement by requirement">
          <ul className={rows}>
            {asked.slice(0, MOST).map((m: any, i: number) => (
              <Asked key={i} name={m.requirement} status={m.status} note={m.required ? "Required" : "Preferred"} evidence={m.evidence} />
            ))}
          </ul>
          {asked.length > MOST && <p className="mt-2 text-sm text-muted-foreground">And {asked.length - MOST} more requirements.</p>}
        </Block>
      )}

      {result.gaps?.length > 0 && (
        <Block title="Gaps to close">
          <ul className={rows}>
            {result.gaps.map((gap: any, i: number) => (
              <li key={i} className="py-3">
                <p className="font-medium">
                  {gap.requirement} <span className="font-normal text-muted-foreground">({gap.required ? "required" : "preferred"})</span>
                </p>
                {gap.impact && <p className="mt-0.5 max-w-[70ch] text-sm text-muted-foreground">{gap.impact}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {(result.matchedRequiredSkills?.length > 0 || result.missingRequiredSkills?.length > 0) && (
        <Block title="Skills">
          <div className="space-y-5">
            <SkillGroup title="Required, in your CV" items={result.matchedRequiredSkills} tone="have" />
            <SkillGroup title="Required, not in your CV" items={result.missingRequiredSkills} tone="missing" />
            <SkillGroup title="Preferred, in your CV" items={result.matchedPreferredSkills} tone="have" />
            <SkillGroup title="Preferred, not in your CV" items={result.missingPreferredSkills} tone="missing" />
          </div>
        </Block>
      )}

      {result.atsKeywords && (
        <Block title="Job keywords">
          <div className="space-y-5">
            <SkillGroup title={`In your CV (${result.atsKeywords.matched?.length ?? 0})`} items={result.atsKeywords.matched} tone="have" />
            <SkillGroup title={`Not in your CV (${result.atsKeywords.missing?.length ?? 0})`} items={result.atsKeywords.missing} tone="missing" />
          </div>
        </Block>
      )}

      <Single
        title="Experience"
        m={years}
        extra={years?.yearsRequired != null ? `Years asked for: ${years.yearsRequired}+. Years your CV shows: ${years.yearsDemonstrated ?? "not stated"}.` : undefined}
      />
      <Single title="Education" m={result.educationMatch} />
      <Single title="Certifications" m={result.certificationMatch} />

      {result.responsibilityMatch && (
        <Block title="Responsibilities">
          <ul className={rows}>
            {(result.responsibilityMatch.matched || []).map((r: any, i: number) => (
              <Asked key={i} name={r.responsibility} status={r.status} evidence={r.evidence} />
            ))}
          </ul>
          {result.responsibilityMatch.notes && <p className="mt-2 text-sm text-muted-foreground">{result.responsibilityMatch.notes}</p>}
        </Block>
      )}

      {result.softSkillMatches?.length > 0 && (
        <Block title="Soft skills">
          <ul className={rows}>
            {result.softSkillMatches.map((s: any, i: number) => (
              <Asked key={i} name={s.softSkill} status={s.status} evidence={s.evidence} />
            ))}
          </ul>
        </Block>
      )}

      {(result.roleAlignment || result.domainAlignment) && (
        <Block title="Role and field">
          <div className="max-w-[70ch] space-y-2">
            {result.roleAlignment && (
              <p>
                <span className="font-medium">Role:</span> {result.roleAlignment}. {result.roleAlignmentSummary}
              </p>
            )}
            {result.domainAlignment && (
              <p>
                <span className="font-medium">Field:</span> {result.domainAlignment.status}. {result.domainAlignment.summary}
              </p>
            )}
          </div>
        </Block>
      )}

      {result.strengths?.length > 0 && (
        <Block title="What works">
          <Points items={result.strengths} />
        </Block>
      )}
      {result.explanation && (
        <Block title="Summary of the comparison">
          <p className="max-w-[70ch] leading-relaxed">{result.explanation}</p>
        </Block>
      )}
      {result.notes?.length > 0 && (
        <Block title="Notes">
          <Points items={result.notes} />
        </Block>
      )}
    </>
  );
}
