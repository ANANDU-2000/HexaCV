/** One person can never read, change, send or delete what belongs to another. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { getApplication } from "./applications/store";
import { sendNow } from "./automation/manual";
import { listItems } from "./automation/queue";
import { saveSettings, getSettings } from "./automation/settings";
import { keepCvFile } from "./cv/originals";
import * as db from "./db";
import { SEND_SCOPE, type GmailDeps } from "./gmail/client";
import { finishConnect, receiveCallback, startConnect } from "./gmail/connection";
import { listPosts, savePost } from "./hiring/posts";
import { appRouter } from "./routers";
import { getStore, resetStoreForTests } from "./store";

beforeAll(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:3100/api/gmail/callback");
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 9).toString("base64"));
});
afterAll(() => vi.unstubAllEnvs());

const sent: string[] = [];
const idToken = `x.${Buffer.from(JSON.stringify({ email: "asha@gmail.com" })).toString("base64url")}.y`;
const gmail: GmailDeps = {
  fetch: (async (url: unknown, init?: RequestInit) => {
    if (String(url).includes("/token")) {
      return new Response(JSON.stringify({ refresh_token: "r", access_token: "a", id_token: idToken, scope: SEND_SCOPE }));
    }
    sent.push(Buffer.from(JSON.parse(String(init?.body)).raw, "base64url").toString());
    return new Response(JSON.stringify({ id: `msg-${sent.length}` }), { status: 200 });
  }) as typeof fetch,
};

const as = (id: string) =>
  appRouter.createCaller({
    user: { id, role: "user", name: id, email: `${id}@example.com`, suspended: false },
    req: { headers: {} },
    res: {},
  } as unknown as TrpcContext);

const CONTENT = JSON.stringify({
  sections: [
    { id: "header", type: "header", title: "", order: 0, content: { header: { name: "Asha Nair", email: "asha@example.com", phone: "", location: "Kochi", links: [] } } },
    { id: "summary", type: "summary", title: "Summary", order: 1, content: { summary: "React developer." } },
  ],
});

let resumeId: string;
let applicationId: string;
let postId: string;
let fileId: string;

beforeEach(async () => {
  resetStoreForTests();
  sent.length = 0;
  await saveSettings({ ...(await getSettings()), enabled: true, requirePaid: false });
  for (const id of ["asha", "ben"]) {
    await db.syncUser({ id, email: `${id}@example.com`, name: id, loginMethod: "password", adminClaim: false });
  }
  resumeId = (await as("asha").resume.create({ title: "Asha CV", templateId: "classic-ats-blue", content: CONTENT })).id;
  const post = await savePost("asha", {
    title: "React Developer",
    company: "Acme",
    location: "Kochi",
    text: "We are hiring a React Developer at Acme, Kochi. Send your resume to jobs@acme.in",
    sourceUrl: "",
    postedOn: null,
    deadline: "",
    salary: "",
    applyUrl: "",
    email: "jobs@acme.in",
    confirmEmail: false,
  });
  postId = post.id;
  applicationId = (await as("asha").applications.create({ resumeId, postId })).id;
  await as("asha").applications.writeEmail({ id: applicationId });
  fileId = (await keepCvFile("asha", "asha.txt", "txt", Buffer.from("Asha's CV")))!.id;
  const state = new URL(await startConnect("asha")).searchParams.get("state")!;
  await finishConnect("asha", await receiveCallback(state, "code", gmail));
});

describe("another signed-in person", () => {
  it("can't read or change a CV, its history or its files", async () => {
    const ben = as("ben").resume;
    await expect(ben.get({ id: resumeId })).rejects.toThrow();
    await expect(ben.update({ id: resumeId, title: "Mine now" })).rejects.toThrow();
    await expect(ben.delete({ id: resumeId })).rejects.toThrow();
    await expect(ben.restore({ id: resumeId })).rejects.toThrow();
    await expect(ben.duplicate({ id: resumeId, title: "Copy" })).rejects.toThrow();
    await expect(ben.restoreVersion({ resumeId, versionId: "x" })).rejects.toThrow();
    expect(await ben.getHistory({ resumeId })).toEqual([]);
    await expect(ben.downloadFile({ id: fileId })).rejects.toThrow();
    await ben.deleteFile({ id: fileId }).catch(() => undefined);
    expect(await ben.files()).toEqual([]);
    expect(await ben.list()).toEqual([]);

    expect((await db.getResume(resumeId))?.title).toBe("Asha CV");
    expect(await as("asha").resume.files()).toHaveLength(1);
    await expect(as("ben").cv.write({ resumeId })).rejects.toThrow();
    expect(await as("ben").cv.writing({ resumeId })).toBeNull();
  });

  it("can't open, edit, copy, delete or start from another's application", async () => {
    const ben = as("ben").applications;
    await expect(ben.get({ id: applicationId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(ben.save({ id: applicationId, notes: "seen" })).rejects.toThrow();
    await expect(ben.writeEmail({ id: applicationId })).rejects.toThrow();
    await expect(ben.draft({ id: applicationId, questions: [] })).rejects.toThrow();
    await expect(ben.saveAsResume({ id: applicationId })).rejects.toThrow();
    await ben.remove({ id: applicationId }).catch(() => undefined);
    await expect(ben.create({ resumeId, postId })).rejects.toThrow();
    expect(await ben.list()).toEqual([]);
    expect((await getApplication("asha", applicationId)).notes).toBe("");
  });

  it("can't send, schedule, cancel, retry or settle another's email", async () => {
    await sendNow("asha", applicationId, true, new Date(), gmail);
    await as("asha").automation.schedule({ applicationId, at: new Date(Date.now() + 3_600_000).toISOString() });
    const [first, second] = await listItems("asha");
    const before = sent.length;

    const ben = as("ben").automation;
    await expect(ben.forApplication({ applicationId })).rejects.toThrow();
    await expect(ben.send({ applicationId, test: true })).rejects.toThrow();
    await expect(ben.schedule({ applicationId, at: new Date(Date.now() + 3_600_000).toISOString() })).rejects.toThrow();
    for (const item of [first, second]) {
      await expect(ben.cancel({ id: item.id })).rejects.toThrow();
      await expect(ben.retry({ id: item.id })).rejects.toThrow();
      await expect(ben.resolve({ id: item.id, sent: false })).rejects.toThrow();
    }
    await ben.stop();
    expect(sent).toHaveLength(before);
    expect((await listItems("asha")).map(i => i.status).sort()).toEqual(["scheduled", "sent"]);
  });

  it("can't see or remove another's hiring post", async () => {
    await as("ben").hiring.remove({ id: postId });
    expect(await as("ben").hiring.list()).toEqual([]);
    expect(await listPosts("asha")).toHaveLength(1);
  });
});

describe("pressing Send twice", () => {
  it("sends one email when both presses arrive together", async () => {
    await Promise.allSettled([
      sendNow("asha", applicationId, false, new Date(), gmail),
      sendNow("asha", applicationId, false, new Date(), gmail),
    ]);
    expect(sent).toHaveLength(1);
    await expect(sendNow("asha", applicationId, false, new Date(), gmail)).rejects.toThrow();
    expect(sent).toHaveLength(1);
    expect((await getApplication("asha", applicationId)).status).toBe("applied");
    expect((await getStore().list("automationQueue", { where: [["userId", "==", "asha"]] })).length).toBe(1);
  });
});
