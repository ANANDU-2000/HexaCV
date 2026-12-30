import { beforeAll, describe, expect, it } from "vitest";
import * as db from "./db";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

/** A CV exactly as the app saves it: a list of sections. */
const SAVED = JSON.stringify({
  sections: [
    { id: "a", type: "header", order: 1, visible: true, content: { header: { name: "Asha Rao", email: "asha@example.test" } } },
    { id: "b", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Web", skills: ["React"] }] } },
  ],
});
const JD = "Frontend Developer. Requirements: React and AWS. Responsibilities: build interfaces.";

describe("older tools read a CV the way the app saves it", () => {
  let caller: ReturnType<typeof appRouter.createCaller>;
  const resumeId = "saved-shape-cv";

  beforeAll(async () => {
    const user = (await db.syncUser({ id: "saved-shape", email: "saved-shape@example.test", name: "Asha", loginMethod: "password", adminClaim: false }))!;
    await db.createResume({ id: resumeId, userId: user.id, title: "CV", templateId: "classic-ats-blue", content: SAVED });
    caller = appRouter.createCaller({ user, req: { headers: {} }, res: {} } as unknown as TrpcContext);
  });

  it("reviews it", async () => {
    const { analysis } = await caller.ai.analyzeResume({ resumeId });
    const skills = analysis.categoryScores.find((c) => c.id === "skills")!;
    expect(skills.notes).toEqual(["1 skill across 1 category"]);
  });

  it("matches it against a job", async () => {
    const { match } = await caller.ai.matchResumeToJob({ resumeId, jobDescription: JD });
    expect(match.matchedRequiredSkills).toContain("react");
  });
});
