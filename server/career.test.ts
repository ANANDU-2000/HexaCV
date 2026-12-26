import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportAccount, deleteAccountData } from "./account/data";
import type { TrpcContext } from "./_core/context";
import { writeIndex, type IndexEntry } from "./jobs/jobIndex";
import { appendCredit, getCreditBalance } from "./credits";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

const llm = vi.hoisted(() => vi.fn());
vi.mock("./usageTracker", async original => ({
  ...(await original<typeof import("./usageTracker")>()),
  trackedInvokeLLM: llm,
}));

const reply = (body: unknown) => ({ choices: [{ message: { content: typeof body === "string" ? body : JSON.stringify(body) } }] });
const answers = (body: unknown) => llm.mockResolvedValue(reply(body));

const caller = (id: string) =>
  appRouter.createCaller({
    user: { id, role: "user", name: "T", email: "t@example.test" },
    req: {},
    res: {},
  } as unknown as TrpcContext);

const JOB = "a".repeat(32);
async function seed(credits = 3) {
  const summary = {
    id: JOB, title: "Frontend Developer", company: "Globex", location: "Pune", cities: ["Pune"], workMode: "hybrid",
    level: "entry", minYears: 0, isTech: true, skills: ["React", "Docker"], employmentType: null, salary: null,
    postedAt: null, source: "greenhouse", publisher: null, applyUrl: "https://globex.example.com/1",
    firstSeenAt: "2026-12-01", lastSeenAt: "2026-12-20",
  };
  await getStore().set("jobs", JOB, { ...summary, description: "React and Docker. B.Tech preferred.", status: "open" });
  await writeIndex([{ ...summary, sourceId: "s", dedupeKey: "k", contentHash: "h", hidden: false } as IndexEntry]);
  await getStore().set("careerProfiles", "me", {
    userId: "me", headline: "", skills: ["React"], yearsExperience: 0, cities: [], workModes: [], targetRoles: ["Frontend Developer"],
  });
  await appendCredit({ userId: "me", delta: credits, reason: "admin_grant", idempotencyKey: "seed" });
}

beforeEach(async () => {
  resetStoreForTests();
  llm.mockReset();
  await getStore().set("config", "plans", { free: { creditsPerMonth: 0 } });
});

const roadmap = {
  day30: [{ skill: "Docker", title: "Learn images", detail: "See https://made-up.example/course" }, { skill: "Cobol", title: "Learn Cobol", detail: "" }],
  day60: [{ skill: "Docker", title: "Containerise a project", detail: "" }],
  day90: [{ skill: "Docker", title: "Explain your setup", detail: "" }],
};

describe("recommendations and gaps", () => {
  it("suggests real listings with reasons, without calling AI", async () => {
    await seed();
    const { items, basis } = await caller("me").career.recommendations();
    expect(basis).toBe("profile");
    expect(items[0].job.applyUrl).toBe("https://globex.example.com/1");
    expect(items[0].match.missing).toEqual(["Docker"]);
    expect(items[0].match.checks.map(c => c.label)).toContain("Education");
    expect((await caller("me").career.gaps({ role: "Frontend Developer" })).gaps.map(g => g.skill)).toContain("Docker");
    expect(llm).not.toHaveBeenCalled();
  });
  it("says there is nothing to go on for an empty profile", async () => {
    const result = await caller("new").career.recommendations();
    expect(result).toEqual({ basis: "none", items: [] });
  });
});

describe("roadmaps", () => {
  it("costs one credit, drops skills and links it wasn't given, and tracks progress per person", async () => {
    await seed();
    answers(roadmap);
    const made = await caller("me").career.createRoadmap({ jobId: JOB });
    expect(await getCreditBalance("me")).toBe(2);
    expect(made.phases[0].activities).toHaveLength(1);
    expect(made.phases[0].activities[0].detail).toBe("See");
    const next = await caller("me").career.setActivityDone({ id: made.id, activityId: made.phases[0].activities[0].id, done: true });
    expect(next.phases[0].activities[0].done).toBe(true);
    await expect(caller("other").career.setActivityDone({ id: made.id, activityId: "a1", done: false })).rejects.toThrow("not found");
    await expect(caller("other").career.deleteRoadmap({ id: made.id })).rejects.toThrow("not found");
  });
  it("gives the credit back when the reply is malformed or the provider fails", async () => {
    await seed();
    answers("not json");
    await expect(caller("me").career.createRoadmap({ jobId: JOB })).rejects.toThrow("no credit was used");
    llm.mockRejectedValue(new Error("LLM call timed out after 45000ms"));
    await expect(caller("me").career.createRoadmap({ jobId: JOB })).rejects.toThrow("no credit was used");
    expect(await getCreditBalance("me")).toBe(3);
    expect(await caller("me").career.roadmaps()).toEqual([]);
  });
  it("refuses with no credit and does not call AI", async () => {
    await seed(0);
    await expect(caller("me").career.createRoadmap({ jobId: JOB })).rejects.toThrow("out of credits");
    expect(llm).not.toHaveBeenCalled();
  });
});

describe("interview practice", () => {
  const questions = { questions: Array.from({ length: 5 }, (_, i) => `Question number ${i + 1} about SQL?`) };
  const review = { rating: 4, strengths: ["Clear"], improvements: ["Give an example"], outline: "State, explain, example." };

  it("charges once per set, limits tries and keeps sets private", async () => {
    await seed();
    answers(questions);
    const set = await caller("me").interview.start({ topic: "SQL" });
    answers(review);
    const answer = { id: set.id, index: 0, answer: "A join combines rows from two tables." };
    for (let i = 0; i < 3; i++) await caller("me").interview.answer(answer);
    await expect(caller("me").interview.answer(answer)).rejects.toThrow("limited to 3");
    expect(await getCreditBalance("me")).toBe(2);
    expect((await caller("me").interview.list())[0].questions[0].feedback?.rating).toBe(4);
    await expect(caller("other").interview.answer(answer)).rejects.toThrow("not found");
    expect(await caller("other").interview.list()).toEqual([]);
  });
  it("keeps the answer and the try when feedback fails", async () => {
    await seed();
    answers(questions);
    const set = await caller("me").interview.start({ topic: "SQL" });
    answers({ rating: 99 });
    await expect(caller("me").interview.answer({ id: set.id, index: 1, answer: "My saved answer here." })).rejects.toThrow("it is saved");
    const [saved] = await caller("me").interview.list();
    expect(saved.questions[1]).toMatchObject({ answer: "My saved answer here.", attempts: 0, feedback: null });
  });
});

describe("career assistant", () => {
  it("charges one credit per ten messages and keeps history", async () => {
    await seed();
    answers({ reply: "Learn Docker next. Apply at https://fake.example", jobIds: [JOB, "b".repeat(32)] });
    let chat = await caller("me").assistant.send({ text: "What should I learn?" });
    expect(chat.messages[1].jobs?.map(j => j.id)).toEqual([JOB]);
    expect(chat.messages[1].text).toBe("Learn Docker next. Apply at");
    for (let i = 0; i < 9; i++) chat = await caller("me").assistant.send({ conversationId: chat.id, text: "And after that?" });
    expect(await getCreditBalance("me")).toBe(2);
    await caller("me").assistant.send({ conversationId: chat.id, text: "One more question" });
    expect(await getCreditBalance("me")).toBe(1);
    expect(chat.messages).toHaveLength(20);
    expect(llm.mock.calls[1][1].messages[1].content).toContain("What should I learn?");
  });
  it("takes one credit when two messages arrive at once", async () => {
    await seed();
    answers({ reply: "Hello" });
    const results = await Promise.allSettled([caller("me").assistant.send({ text: "First" }), caller("me").assistant.send({ text: "Second" })]);
    expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(await getCreditBalance("me")).toBe(2);
  });
  it("costs nothing when the provider fails, and hides chats from others", async () => {
    await seed();
    llm.mockRejectedValue(new Error("provider down"));
    await expect(caller("me").assistant.send({ text: "Hello there" })).rejects.toThrow("no credit was used");
    expect(await getCreditBalance("me")).toBe(3);
    answers({ reply: "Hello" });
    const chat = await caller("me").assistant.send({ text: "Hello again" });
    await expect(caller("other").assistant.get({ id: chat.id })).rejects.toThrow("not found");
    await expect(caller("other").assistant.send({ conversationId: chat.id, text: "Let me in" })).rejects.toThrow("not found");
  });
  it("needs a signed-in user", async () => {
    const anonymous = appRouter.createCaller({ user: null, req: {}, res: {} } as unknown as TrpcContext);
    await expect(anonymous.assistant.send({ text: "Hello" })).rejects.toThrow();
    await expect(anonymous.interview.list()).rejects.toThrow();
    await expect(anonymous.career.roadmaps()).rejects.toThrow();
  });
});

describe("account data", () => {
  it("exports and deletes chats, practice sets and roadmaps", async () => {
    await seed();
    answers(roadmap);
    const made = await caller("me").career.createRoadmap({ jobId: JOB });
    answers({ reply: "Hello" });
    await caller("me").assistant.send({ text: "Hello there" });
    const copy = (await exportAccount("me")) as unknown as Record<string, unknown[]>;
    expect([copy.roadmaps.length, copy.conversations.length]).toEqual([1, 1]);
    await deleteAccountData("me");
    expect(await getStore().count("conversations")).toBe(0);
    expect(await getStore().count("roadmaps")).toBe(0);
    expect(await getStore().get("creditCharges", made.id)).toBeNull();
    expect(await getStore().get("creditCharges", "chat_me_0")).toBeNull();
  });
});
