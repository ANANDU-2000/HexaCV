/** Start from a CV file, pasted text or LinkedIn. No account needed to begin. */
import { useCallback, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, ChevronDown, FileText, Linkedin, Pencil, Upload } from "lucide-react";
import { useResumeUpload } from "@/_core/hooks/useResumeUpload";
import ParseLoader from "@/components/ParseLoader";
import { track } from "@/lib/analytics";
import { createDraftId, saveEntryDraft, summarizeParsed, type EntryDraft } from "@/lib/entryDraft";
import { prefillTargetRoleFromParsed } from "@/lib/targetDraft";
import { Button } from "@/shared/ui/button";
import { FloatingLabelTextarea } from "@/shared/ui/floating-field";

/** Another way in: a row that opens, or goes to, its own step. */
const row = "flex min-h-16 w-full items-center gap-4 py-3 text-left hover:text-primary";

function RowText({ icon: Icon, title, text }: { icon: typeof Upload; title: string; text: string }) {
  return (
    <>
      <Icon className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{text}</span>
      </span>
    </>
  );
}

export default function ResumeStart() {
  const [, setLocation] = useLocation();
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const { parseFile, parsing, phase, error, setError } = useResumeUpload();

  const keep = useCallback((next: EntryDraft) => {
    saveEntryDraft(next);
    setDraft(next);
  }, []);

  const handleFile = async (file: File) => {
    const parsed = await parseFile(file);
    if (!parsed) return;
    const summary = summarizeParsed(parsed);
    keep({
      id: createDraftId(),
      source: "upload",
      filename: file.name,
      parsed,
      name: summary.name,
      sectionsFound: summary.sectionsFound,
      createdAt: new Date().toISOString(),
    });
    // Carry the role found in the file into the job-specific tools.
    prefillTargetRoleFromParsed(parsed);
    setLocation("/cv/view?from=draft");
  };

  const usePasted = () => {
    const rawText = pasteText.trim();
    if (!rawText) return;
    setError(null);
    track("cv_upload", { method: "paste" });
    keep({ id: createDraftId(), source: "paste", rawText, sectionsFound: [], createdAt: new Date().toISOString() });
  };

  return (
    <div>
      <div
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors sm:p-10 ${dragging ? "border-primary bg-accent-soft" : "border-input bg-card"}`}
        onDragOver={event => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
      >
        <p className="text-lg font-semibold tracking-tight">
          Drop your CV here<span className="sr-only"> or choose a file</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">PDF or Word</p>
        <Button type="button" variant="secondary" size="lg" className="mt-5" onClick={() => fileInput.current?.click()}>
          <Upload aria-hidden /> Upload your CV
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          aria-label="Your CV file"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        {error && (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="mt-6 divide-y divide-border border-y border-border">
      <div>
        <button type="button" className={row} aria-expanded={pasting} onClick={() => setPasting(open => !open)}>
          <RowText icon={Pencil} title="Paste your experience" text="We arrange it into CV sections" />
          <ChevronDown className={`size-5 shrink-0 text-muted-foreground transition-transform ${pasting ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {pasting && (
          <div className="space-y-3 pb-5 pt-2">
            <FloatingLabelTextarea
              value={pasteText}
              onChange={event => setPasteText(event.target.value)}
              label="Paste your experience, education and skills"
              wrapClassName="w-full"
              className="min-h-[160px]"
            />
            <Button type="button" className="w-full" disabled={!pasteText.trim()} onClick={usePasted}>
              Use this text
            </Button>
          </div>
        )}
      </div>

      <button type="button" className={row} onClick={() => setLocation("/builder/linkedin")}>
        <RowText icon={Linkedin} title="Use your LinkedIn profile" text="Paste the text from it" />
        <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      </div>

      {draft && (
        <div role="status" className="mt-4 flex items-start gap-3 rounded-lg bg-accent-soft p-4">
          <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {draft.name ? `We found: ${draft.name}` : draft.filename ? `Ready: ${draft.filename}` : "Your draft is ready"}
            </p>
            {!!draft.sectionsFound?.length && (
              <p className="mt-1 text-sm text-muted-foreground">Sections: {draft.sectionsFound.join(", ")}</p>
            )}
            <Button
              type="button"
              className="mt-3"
              onClick={() => setLocation("/cv/view?from=draft")}
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <p className="mt-4 text-sm text-muted-foreground">
        No account needed to upload or paste. A guest draft stays in this browser.
      </p>
      <ParseLoader open={parsing} phase={phase} />
    </div>
  );
}
