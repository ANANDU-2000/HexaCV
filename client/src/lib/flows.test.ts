import { describe, expect, it } from "vitest";
import type { Interview, Phase } from "@shared/career";
import type { QueueItem, QueueStatus } from "@shared/automation";
import type { ApplicationSummary } from "@shared/applications";
import { answerShape, currentPhase, firstOpenQuestion } from "./careerFlow";
import { queueGroups } from "./queue";
import { nextStep } from "./today";

const app = (over: Partial<ApplicationSummary>): ApplicationSummary => ({
  id: "a",
  status: "draft",
  followUpDate: null,
  appliedAt: null,
  interviewAt: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  title: "Developer",
  company: "Example",
  ...over,
});
const sending = (status: "scheduled" | "failed" | "cancelled" | "check") => ({ status, to: "x@example.com", test: false, at: "2026-12-20T00:00:00.000Z", messageId: null });
const step = (over: Partial<ApplicationSummary>) => nextStep(app(over), "2026-12-29");

describe("nextStep", () => {
  it("puts an email that needs a look before the status", () => {
    expect(step({ delivery: sending("scheduled") })?.text).toBe("Read the email before it goes");
    expect(step({ delivery: sending("failed") })).toEqual({ text: "Check the email that didn't go through", due: true });
    expect(step({ delivery: sending("check") })?.due).toBe(true);
    expect(step({ delivery: sending("cancelled") })?.text).toBe("Finish preparing it");
  });

  it("says what each status is waiting for", () => {
    expect(step({ status: "ready" })?.text).toBe("Send it, then mark it applied");
    expect(step({ status: "applied" })?.text).toBe("Set a follow-up date");
    expect(step({ status: "applied", followUpDate: "2026-12-29" })).toEqual({ text: "Follow up with them", due: true });
    expect(step({ status: "applied", followUpDate: "2027-01-05" })?.text).toBe("Follow up on 5 Jan");
    expect(step({ status: "replied" })?.text).toBe("Answer them, and add any interview date");
    expect(step({ status: "interview" })?.text).toBe("Add the interview date");
    expect(step({ status: "interview", interviewAt: "2027-01-02T10:00" })?.text).toBe("Prepare for the interview on 2 Jan");
    expect(step({ status: "interview", interviewAt: "2026-12-20T10:00" })?.text).toBe("Record how the interview went");
    expect(step({ status: "offer" })?.text).toBe("Note the offer details");
  });

  it("has nothing to ask once it is closed", () => {
    expect(step({ status: "rejected" })).toBeNull();
    expect(step({ status: "withdrawn" })).toBeNull();
  });
});

describe("queueGroups", () => {
  const item = (id: string, status: QueueStatus) => ({ id, status }) as QueueItem;
  it("separates what needs the person from what is waiting and what is over", () => {
    const groups = queueGroups([item("s", "sent"), item("w", "scheduled"), item("c", "confirm"), item("f", "failed"), item("k", "check"), item("g", "sending"), item("x", "cancelled")]);
    expect(groups.needsYou.map(i => i.id)).toEqual(["c", "f", "k"]);
    expect(groups.waiting.map(i => i.id)).toEqual(["w", "g"]);
    expect(groups.history.map(i => i.id)).toEqual(["s", "x"]);
  });
});

describe("interview practice", () => {
  const set = (rated: boolean[]) =>
    ({ questions: rated.map(r => ({ feedback: r ? { rating: 3 } : null })) }) as unknown as Interview;
  it("opens at the first question without feedback, else the first", () => {
    expect(firstOpenQuestion(set([true, true, false, false]))).toBe(2);
    expect(firstOpenQuestion(set([true, true]))).toBe(0);
  });
  it("suggests a story shape for people topics and another for technical ones", () => {
    expect(answerShape("Behavioural")).toEqual(answerShape("HR"));
    expect(answerShape("HR")[0]).toContain("Situation");
    expect(answerShape("Python")[0]).not.toContain("Situation");
  });
});

describe("currentPhase", () => {
  const phase = (days: 30 | 60 | 90, done: boolean[]): Phase => ({
    days,
    activities: done.map((d, i) => ({ id: `${days}-${i}`, skill: "SQL", title: "t", detail: "", done: d })),
  });
  it("is the first phase with something left", () => {
    expect(currentPhase([phase(30, [true]), phase(60, [true, false]), phase(90, [false])])).toBe(60);
    expect(currentPhase([phase(30, [true])])).toBeNull();
  });
});
