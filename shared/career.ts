/** Roadmaps, interview practice and the career assistant. */
export const MESSAGES_PER_CREDIT = 10;
export const QUESTIONS_PER_SET = 5;
/** Feedback runs per question, so one credit can't be run forever. */
export const MAX_ATTEMPTS = 3;
export const MAX_MESSAGE = 1500;
export const MAX_ANSWER = 3000;

export const INTERVIEW_TOPICS = [
  "Python",
  "Django",
  "React",
  "JavaScript",
  "SQL",
  "Machine learning",
  "AI engineering",
  "HR",
  "Behavioural",
] as const;
export type InterviewTopic = (typeof INTERVIEW_TOPICS)[number];

export type Activity = { id: string; skill: string; title: string; detail: string; done: boolean };
export type Phase = { days: 30 | 60 | 90; activities: Activity[] };
export type Roadmap = { id: string; target: string; skills: string[]; phases: Phase[]; createdAt: string };

export type Feedback = { rating: number; strengths: string[]; improvements: string[]; outline: string };
export type InterviewQuestion = { question: string; answer: string; feedback: Feedback | null; attempts: number };
export type Interview = {
  id: string;
  topic: InterviewTopic;
  questions: InterviewQuestion[];
  createdAt: string;
  updatedAt: string;
};

export type ChatJob = { id: string; title: string; company: string; location: string };
export type ChatMessage = { role: "user" | "assistant"; text: string; jobs?: ChatJob[]; at: string };
export type Conversation = { id: string; title: string; messages: ChatMessage[]; createdAt: string; updatedAt: string };

/** AI text never gets to hand the reader a link. */
export const stripLinks = (text: string) =>
  text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
