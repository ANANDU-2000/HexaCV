import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

const STEPS = [
  "Reading your file",
  "Finding your contact details",
  "Finding experience, education and skills",
  "Sorting them into sections",
  "Building your CV",
] as const;

/** Real work phases from Landing.handleFile — drives the loader floor. */
export type ParsePhase =
  | "idle"
  | "reading"
  | "encoding"
  | "uploading"
  | "extracting"
  | "done";

const PHASE_MIN_STEP: Record<ParsePhase, number> = {
  idle: 0,
  reading: 0,
  encoding: 0,
  uploading: 1,
  extracting: 2,
  done: STEPS.length - 1,
};

/**
 * Extraction process window shown while a PDF/DOCX is being parsed.
 * Step floor follows real `phase` from the parent; a slow timer only fills
 * remaining steps so the UI never claims "done" before the network returns.
 */
export default function ParseLoader({
  open,
  phase = "reading",
}: {
  open: boolean;
  phase?: ParsePhase;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const phaseFloor = PHASE_MIN_STEP[phase] ?? 0;

  useEffect(() => {
    if (!open) {
      setStepIdx(0);
      return;
    }
    setStepIdx((i) => Math.max(i, phaseFloor));
  }, [open, phaseFloor]);

  useEffect(() => {
    if (!open || phase === "done") return;
    // Slow fill only toward the last step — never past "structuring" until done.
    const id = setInterval(() => {
      setStepIdx((i) => {
        const floor = PHASE_MIN_STEP[phase] ?? 0;
        const cap = STEPS.length - 2; // hold on last active step until phase=done
        return Math.min(Math.max(i, floor) + 1, cap);
      });
    }, 900);
    return () => clearInterval(id);
  }, [open, phase]);

  useEffect(() => {
    if (phase === "done") {
      setStepIdx(STEPS.length - 1);
    }
  }, [phase]);

  if (!open) return null;

  const displayIdx = Math.max(stepIdx, phaseFloor);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background px-4" role="status" aria-live="polite" aria-busy="true">
      <div className="w-full max-w-md">
        <h1 className="type-page">Reading your CV</h1>
        <p className="mt-2 text-muted-foreground">This usually takes under a minute. Keep this page open.</p>
        <ol className="mt-8 border-t border-border">
          {STEPS.map((step, idx) => {
            const done = idx < displayIdx || phase === "done";
            const active = idx === displayIdx && phase !== "done";
            return (
              <li key={step} className={`flex min-h-12 items-center gap-3 border-b border-border ${active ? "font-medium" : "text-muted-foreground"}`}>
                <span className="flex size-5 shrink-0 items-center justify-center" aria-hidden>
                  {done ? <Check className="size-4 text-success" /> : active ? <Loader2 className="size-4 animate-spin text-primary" /> : <span className="size-1.5 rounded-full bg-border" />}
                </span>
                {step}
                {done && <span className="sr-only">, done</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
