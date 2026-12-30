/**
 * A cover letter from one CV and one job. It lives on this page only: nothing
 * is saved, and the stored CV is never changed.
 */
import NamedCheckList from "@/components/NamedCheckList";
import { selectClass } from "@/components/jobs/parts";
import {
  Block,
  CvField,
  JobField,
  Points,
  TextField,
  ToolDesk,
  missing,
  pickCv,
  toolError,
  type CvToolProps,
} from "@/components/tools/parts";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Textarea } from "@/shared/ui/textarea";
import { Copy, Pencil, RotateCcw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const TONES = [
  ["professional", "Professional"],
  ["confident", "Confident"],
  ["concise", "Concise"],
  ["warm", "Warm"],
] as const;

const LENGTHS = [
  ["short", "Short, 150 to 220 words"],
  ["standard", "Standard, 250 to 400 words"],
  ["detailed", "Detailed, 400 to 550 words"],
] as const;

const EMPTY = {
  job: "",
  company: "",
  manager: "",
  country: "",
  tone: "professional",
  length: "standard",
  context: "",
};

export default function CoverLetterPanel({
  resumes,
  activeResumeId,
  onSelectResume,
}: CvToolProps) {
  const [chosen, setChosen] = useState(activeResumeId);
  const cvId = pickCv(chosen, resumes);
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (value: string) =>
    setForm(now => ({ ...now, [key]: value }));
  const [result, setResult] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  /** The letter as it stands, with the person's own edits. */
  const [letter, setLetter] = useState("");

  const write = trpc.ai.generateCoverLetter.useMutation({
    onSuccess: (data: any) => {
      setResult(data.result);
      setLetter(data.result.fullText || "");
      setEditing(false);
    },
    onError: (err: any) =>
      toast.error(
        toolError(err, "The letter wasn't written. Please try again.")
      ),
  });

  const run = () => {
    const problem = missing({ cv: cvId, job: form.job });
    if (problem) return void toast.error(problem);
    write.mutate({
      resumeId: cvId,
      jobDescription: form.job.trim(),
      companyName: form.company.trim() || undefined,
      hiringManagerName: form.manager.trim() || undefined,
      targetCountryCode: form.country.trim() || undefined,
      tone: form.tone as any,
      length: form.length as any,
      additionalContext: form.context.trim() || undefined,
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      toast.success("Letter copied");
    } catch {
      toast.error("Couldn't copy. Select the text and copy it.");
    }
  };

  const choice = (
    name: string,
    key: "tone" | "length",
    options: ReadonlyArray<readonly [string, string]>
  ) => (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {name}
      <select
        className={selectClass}
        value={form[key]}
        onChange={e => set(key)(e.target.value)}
      >
        {options.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );

  const words = letter.trim() ? letter.trim().split(/\s+/).length : 0;
  return (
    <ToolDesk
      title="Cover letter"
      intro="A letter for one job, written from your CV. It never adds an employer, a number or a qualification you don't have."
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
          <JobField value={form.job} onChange={set("job")} rows={7} />
          <TextField
            name="Company (optional)"
            value={form.company}
            onChange={set("company")}
            maxLength={300}
          />
          <TextField
            name="Hiring manager (optional)"
            value={form.manager}
            onChange={set("manager")}
            maxLength={300}
          />
          {choice("Tone", "tone", TONES)}
          {choice("Length", "length", LENGTHS)}
          <TextField
            name="Country code (optional)"
            value={form.country}
            onChange={set("country")}
            placeholder="IN"
            maxLength={10}
          />
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            True facts your CV leaves out (optional)
            <Textarea
              rows={3}
              maxLength={5000}
              className="font-normal"
              value={form.context}
              onChange={e => set("context")(e.target.value)}
            />
          </label>
        </>
      }
      action={result ? "Write it again" : "Write the letter"}
      pending={write.isPending}
      pendingText="Writing the letter from your CV"
      onRun={run}
      note={
        result
          ? "Uses 1 credit and replaces the letter on the right."
          : "Uses 1 credit."
      }
      empty="The letter will show here. Read it, change what you like, then copy it."
      result={
        result &&
        (!result.fullText ? (
          <div role="alert" className="rounded-xl bg-muted p-6 lg:p-10">
            <h2 className="type-title">No letter was written</h2>
            <p className="mt-1 max-w-[52ch] text-muted-foreground">
              The AI that writes letters didn't answer. No credit was used. Try
              again in a few minutes.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="type-title">Your letter</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-2 text-sm tabular-nums text-muted-foreground">
                  {words} words
                </span>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setEditing(!editing)}
                >
                  <Pencil className="size-4" aria-hidden />{" "}
                  {editing ? "Done editing" : "Edit"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={!letter}
                  onClick={copy}
                >
                  <Copy className="size-4" aria-hidden /> Copy
                </Button>
              </div>
            </div>
            {/* A sheet of paper on the wash, as it would be sent. */}
            <div className="rounded-xl bg-muted p-3 sm:p-8">
              {editing ? (
                <Textarea
                  aria-label="Cover letter text"
                  rows={20}
                  className="bg-card p-5 text-base leading-relaxed sm:p-8"
                  value={letter}
                  onChange={e => setLetter(e.target.value)}
                />
              ) : (
                <div className="min-h-80 whitespace-pre-wrap break-words bg-card p-5 text-base leading-relaxed shadow-paper sm:p-10">
                  {letter}
                </div>
              )}
            </div>
            <div className="mt-8">
              <NamedCheckList
                title="What was checked in this letter"
                checks={result.checks ?? []}
              />
            </div>
            {result.warnings?.length > 0 && (
              <Block title="Read these before you send it">
                <Points items={result.warnings} />
              </Block>
            )}
            {result.evidenceUsed?.length > 0 && (
              <Block title="What it used from your CV">
                <Points items={result.evidenceUsed} />
              </Block>
            )}
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-muted-foreground"
              onClick={() => {
                setResult(null);
                setLetter("");
                setEditing(false);
                setForm(EMPTY);
              }}
            >
              <RotateCcw className="size-4" aria-hidden /> Start over
            </Button>
          </>
        ))
      }
    />
  );
}
