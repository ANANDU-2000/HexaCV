/** Start from a CV file, pasted text or LinkedIn. No account needed to begin. */
import { useCallback, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, FileText, Linkedin, Pencil, Upload } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useResumeUpload } from "@/_core/hooks/useResumeUpload";
import ParseLoader from "@/components/ParseLoader";
import { track } from "@/lib/analytics";
import { createDraftId, saveEntryDraft, summarizeParsed, type EntryDraft } from "@/lib/entryDraft";
import { prefillTargetRoleFromParsed } from "@/lib/targetDraft";
import { Button } from "@/shared/ui/button";
import { FloatingLabelTextarea } from "@/shared/ui/floating-field";

const card = "rounded-2xl border border-border bg-card p-5";
const cardButton = "flex w-full items-start gap-4 text-left";

function CardText({ icon: Icon, title, text }: { icon: typeof Upload; title: string; text: string }) {
  return (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span>
        <span className="block font-display text-lg font-semibold text-foreground">{title}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
      </span>
    </>
  );
}

export default function ResumeStart() {
  const { isAuthenticated } = useAuth();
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
    // Carry the role found in the file into the next step.
    prefillTargetRoleFromParsed(parsed);
    setLocation("/builder/target");
  };

  const usePasted = () => {
    const rawText = pasteText.trim();
    if (!rawText) return;
    setError(null);
    track("cv_upload", { method: "paste" });
    keep({ id: createDraftId(), source: "paste", rawText, sectionsFound: ["Pasted text"], createdAt: new Date().toISOString() });
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        className={`${card} transition-colors ${dragging ? "border-primary" : ""}`}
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
        <button type="button" className={cardButton} onClick={() => fileInput.current?.click()}>
          <CardText icon={Upload} title="Upload your CV" text="PDF or Word. Drop it here or click to browse." />
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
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

      <div className={card}>
        <button type="button" className={cardButton} aria-expanded={pasting} onClick={() => setPasting(open => !open)}>
          <CardText icon={Pencil} title="Paste your experience" text="We arrange it into CV sections." />
        </button>
        {pasting && (
          <div className="mt-4 space-y-3">
            <FloatingLabelTextarea
              value={pasteText}
              onChange={event => setPasteText(event.target.value)}
              label="Paste your experience, education and skills"
              wrapClassName="w-full"
              className="min-h-[160px] bg-background text-sm"
              style={{ fontFamily: "var(--font-sans)" }}
            />
            <Button type="button" className="min-h-11 w-full" disabled={!pasteText.trim()} onClick={usePasted}>
              Use this text
            </Button>
          </div>
        )}
      </div>

      <div className={card}>
        <button type="button" className={cardButton} onClick={() => setLocation("/builder/linkedin")}>
          <CardText icon={Linkedin} title="Import from LinkedIn" text="Paste your profile text." />
        </button>
      </div>

      {draft && (
        <div className={`${card} flex items-start gap-3`}>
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
              variant="accent"
              className="mt-3 min-h-11"
              onClick={() =>
                setLocation(isAuthenticated ? "/builder/review-draft" : "/login?redirect=/builder/review-draft&convert=true")
              }
            >
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <p className="text-sm text-muted-foreground">
        No account needed to upload or paste. A guest draft stays in this browser.
      </p>
      <ParseLoader open={parsing} phase={phase} />
    </div>
  );
}
