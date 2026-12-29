/** Small choices the interview and career plan screens make. */
import type { Interview, InterviewTopic, Phase } from "@shared/career";

export const firstOpenQuestion = (set: Interview) => Math.max(0, set.questions.findIndex(q => !q.feedback));

const STORY = [
  "Situation: where you were and what was going on.",
  "Task: what you had to get done.",
  "Action: what you did yourself.",
  "Result: how it turned out and what you learned.",
];
const TECHNICAL = [
  "Answer in one or two sentences first.",
  "Give an example from your own work or study.",
  "Say when you would not do it that way.",
];

/** A way to order an answer. General advice, not a model answer to the question. */
export const answerShape = (topic: InterviewTopic): string[] => (topic === "HR" || topic === "Behavioural" ? STORY : TECHNICAL);

/** The phase to have open: the first with an activity left. */
export const currentPhase = (phases: Phase[]) => phases.find(p => p.activities.some(a => !a.done))?.days ?? null;
