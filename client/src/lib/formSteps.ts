/** How a form that is being filled reads, step by step. Only what our browser has really said. */
import type { Step } from "@/lib/desk";
import { FORM_STEPS, type FormLive } from "@shared/cloudApply";

export function formSteps({ progress, submit }: Pick<FormLive, "progress" | "submit">): Step[] {
  const at = FORM_STEPS.indexOf(progress?.step ?? "open");
  const count = progress?.total ? `${progress.done} of ${progress.total}` : "";
  const words: [now: string, done: string, later: string][] = [
    ["Opening the company's page", "Opened the company's page", ""],
    ["Adding your CV", "Added your CV", "Add your CV"],
    [`Answering the questions${count && `, ${count}`}`, "Answered from your details", "Answer the questions"],
    ["Checking every answer", "Checked every answer", "Check every answer"],
    ["Sending it", "", submit ? "Send it, and keep the proof" : "You look, then send"],
  ];
  return words.map(([now, done, later], i) => (i < at ? { label: done, state: "done" } : i === at ? { label: now, state: "now" } : { label: later, state: "later" }));
}

/** "0:09" since a run was asked for. */
export function clockSince(since: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
