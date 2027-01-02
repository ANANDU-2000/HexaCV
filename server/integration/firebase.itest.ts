/**
 * The HTTP app against the Firebase Auth and Firestore emulators: real tokens,
 * real Firestore reads, writes and transactions. Run with `npm run test:integration`.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTRPCClient, httpLink } from "@trpc/client";
import superjson from "superjson";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { AppRouter } from "../routers";
import { createApp } from "../_core/app";
import { revokeSessions, setAdminClaim } from "../_core/auth";
import { consumeBuildCredit, createBuild } from "../credits";
import { fulfillVerifiedPayment } from "../payments/razorpay";
import { getStore } from "../store";

const PROJECT = "demo-hexacv";
const AUTH = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const FIRESTORE = process.env.FIRESTORE_EMULATOR_HOST;

let server: Server;
let base: string;

beforeAll(async () => {
  // Never point these tests, which write and delete, at a real project.
  if (!AUTH || !FIRESTORE) throw new Error("Run through `npm run test:integration`: the emulators are not set");
  // Start from an empty database.
  await fetch(`http://${FIRESTORE}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await fetch(`http://${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { method: "DELETE" });
  server = createApp().listen(0, "127.0.0.1");
  await new Promise(done => server.once("listening", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => server?.close());

type Account = { uid: string; token: string };

async function identity(method: string, body: object): Promise<Account> {
  const res = await fetch(`http://${AUTH}/identitytoolkit.googleapis.com/v1/${method}?key=demo-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true, ...body }),
  });
  const data = (await res.json()) as { localId: string; idToken: string };
  if (!res.ok) throw new Error(`${method}: ${JSON.stringify(data)}`);
  return { uid: data.localId, token: data.idToken };
}

const PASSWORD = "emulator-only-password";
const signUp = (email: string) => identity("accounts:signUp", { email, password: PASSWORD });
const signIn = (email: string) => identity("accounts:signInWithPassword", { email, password: PASSWORD });
const google = (sub: string, email: string) =>
  identity("accounts:signInWithIdp", {
    requestUri: "http://localhost",
    postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub, email, email_verified: true }))}&providerId=google.com`,
  });

function client(token?: string, headers: Record<string, string> = {}) {
  return createTRPCClient<AppRouter>({
    links: [
      httpLink({
        url: `${base}/api/trpc`,
        transformer: superjson,
        headers: { ...headers, ...(token && { authorization: `Bearer ${token}` }) },
      }),
    ],
  });
}

const resume = JSON.stringify({
  header: { name: "Asha Rao", jobTitle: "Developer" },
  summary: "Developer who builds web pages with React.",
  skills: [{ category: "Web", skills: ["React", "JavaScript"] }],
  experiences: [],
});

const code = (value: string) => ({ data: { code: value } });

describe("sign-in", () => {
  it("accepts an email account and a Google account", async () => {
    const email = await signUp("email@example.test");
    const viaGoogle = await google("g-1", "google@example.test");
    await expect(client(email.token).auth.me.query()).resolves.toMatchObject({
      id: email.uid,
      loginMethod: "password",
      role: "user",
    });
    await expect(client(viaGoogle.token).auth.me.query()).resolves.toMatchObject({
      id: viaGoogle.uid,
      loginMethod: "google.com",
    });
  });

  it("refuses a missing or forged token", async () => {
    await expect(client().resume.list.query()).rejects.toMatchObject(code("UNAUTHORIZED"));
    await expect(client("not-a-token").resume.list.query()).rejects.toMatchObject(code("UNAUTHORIZED"));
  });

  it("records a guest session and hands it to one account only", async () => {
    const headers = { "x-guest-session-id": "guest-session-1", "x-device-uid": "device-000001" };
    await client(undefined, headers).auth.me.query();
    await expect.poll(() => getStore().get("guestSessions", "guest-session-1")).toBeTruthy();

    const first = await signUp("guest-first@example.test");
    const second = await signUp("guest-second@example.test");
    await client(first.token).auth.convertGuest.mutate({ guestSessionId: "guest-session-1" });
    await client(second.token).auth.convertGuest.mutate({ guestSessionId: "guest-session-1" });
    await expect(getStore().get("guestSessions", "guest-session-1")).resolves.toMatchObject({
      converted: true,
      convertedUserId: first.uid,
    });
  });
});

describe("saved work and ownership", () => {
  it("keeps applications across sign-ins and hides them from others", async () => {
    const owner = await signUp("owner@example.test");
    const other = await signUp("other@example.test");
    const saved = await client(owner.token).resume.create.mutate({
      title: "My resume",
      templateId: "classic-ats-blue",
      content: resume,
    });
    const { id } = await client(owner.token).applications.create.mutate({
      resumeId: saved.id,
      job: {
        title: "Junior frontend developer",
        company: "Example",
        location: "Bengaluru",
        applyUrl: "https://example.com/apply",
        description: "We need a React and JavaScript developer to build our product pages. Docker is a plus.",
      },
    });
    await client(owner.token).applications.save.mutate({ id, status: "applied", followUpDate: "2027-01-15" });

    const again = await signIn("owner@example.test");
    const opened = await client(again.token).applications.get.query({ id });
    expect(opened.application).toMatchObject({ status: "applied", followUpDate: "2027-01-15" });
    expect(opened.application.appliedAt).toBeTruthy();
    expect(opened.skills.matched).toContain("React");
    expect(opened.skills.missing).toContain("Docker");

    await expect(client(other.token).applications.get.query({ id })).rejects.toMatchObject(code("NOT_FOUND"));
    await expect(client(other.token).applications.save.mutate({ id, notes: "x" })).rejects.toMatchObject(
      code("NOT_FOUND")
    );
    await expect(client(other.token).applications.remove.mutate({ id })).rejects.toMatchObject(code("NOT_FOUND"));
    await expect(
      client(other.token).applications.create.mutate({
        resumeId: saved.id,
        job: { title: "Dev", company: "X", location: "", applyUrl: "", description: "" },
      })
    ).rejects.toMatchObject(code("NOT_FOUND"));
    await expect(client(other.token).resume.get.query({ id: saved.id })).rejects.toThrow(/not found/i);
    await expect(client(other.token).applications.list.query()).resolves.toEqual([]);
  });

  it("denies the browser any direct database access", async () => {
    const user = await signUp("direct@example.test");
    await client(user.token).auth.me.query();
    const url = `http://${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/users/${user.uid}`;
    const read = await fetch(url, { headers: { authorization: `Bearer ${user.token}` } });
    expect(read.status).toBe(403);
    const write = await fetch(url, {
      method: "PATCH",
      headers: { authorization: `Bearer ${user.token}`, "content-type": "application/json" },
      body: JSON.stringify({ fields: { role: { stringValue: "admin" } } }),
    });
    expect(write.status).toBe(403);
  });
});

describe("transactions", () => {
  it("never spends more credits than there are", async () => {
    const userId = "credit-race";
    const builds = await Promise.all(Array.from({ length: 5 }, () => createBuild({ userId })));
    const results = await Promise.all(builds.map(b => consumeBuildCredit(userId, b.id)));
    // A free account has 2 a month.
    expect(results.filter(r => r.ok)).toHaveLength(2);
  });

  it("grants one pass when a payment is reported twice at once", async () => {
    const now = new Date();
    await getStore().set("paymentOrders", "order_race", {
      id: "po-race",
      userId: "payer",
      tier: "pro",
      amountPaise: 29900,
      currency: "INR",
      days: 30,
      credits: 60,
      razorpayOrderId: "order_race",
      razorpayPaymentId: null,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    const results = await Promise.all(
      [1, 2].map(() => fulfillVerifiedPayment({ razorpayOrderId: "order_race", razorpayPaymentId: "pay_1" }))
    );
    expect(results.filter(r => !r.duplicate)).toHaveLength(1);
    await expect(getStore().get("subscriptions", "payer")).resolves.toMatchObject({ credits: 60, used: 0 });
  });
});

describe("admin, export and deletion", () => {
  it("keeps AI from a password account until its email is confirmed", async () => {
    const person = await signUp("unconfirmed@example.test");
    // AI is paused for these files; lifted so the refusal seen is this one. It refuses before any model call.
    vi.stubEnv("AI_PAUSED", "false");
    try {
      const ask = client(person.token).ai.analyzeJobDescription.mutate({ jobDescription: "React developer with payment experience." });
      await expect(ask).rejects.toThrow(/Confirm your email/);
    } finally {
      vi.unstubAllEnvs();
    }
    expect((await client(person.token).auth.me.query())?.needsEmailCheck).toBe(true);
  });

  it("refuses admin and account routes once sessions are revoked", async () => {
    const person = await signUp("revoked@example.test");
    await client(person.token).account.export.mutate();
    // Revocation is recorded to the second, so the token must be at least a second older.
    await new Promise(done => setTimeout(done, 1100));
    await revokeSessions(person.uid);
    await expect(client(person.token).account.export.mutate()).rejects.toMatchObject(code("UNAUTHORIZED"));
  });

  it("opens admin routes only to an account with the claim", async () => {
    const person = await signUp("admin@example.test");
    await client(person.token).auth.me.query();
    await expect(client(person.token).admin.users.query({})).rejects.toMatchObject(code("FORBIDDEN"));

    await setAdminClaim(person.uid, true);
    const withClaim = await signIn("admin@example.test");
    await expect(client(withClaim.token).admin.users.query({})).resolves.toBeTruthy();
  });

  it("exports a person's records, then deletes them and the sign-in", async () => {
    const person = await signUp("leaving@example.test");
    const keeper = await signUp("staying@example.test");
    for (const account of [person, keeper]) {
      await client(account.token).resume.create.mutate({
        title: "CV",
        templateId: "classic-ats-blue",
        content: resume,
      });
    }

    const exported = (await client(person.token).account.export.mutate()) as unknown as {
      profile: { id: string };
      resumes: Array<{ userId: string }>;
    };
    expect(exported.profile.id).toBe(person.uid);
    expect(exported.resumes.map(r => r.userId)).toEqual([person.uid]);

    await client(person.token).account.delete.mutate({ confirm: "DELETE" });

    await expect(getStore().list("resumes", { where: [["userId", "==", person.uid]] })).resolves.toEqual([]);
    await expect(getStore().get("users", person.uid)).resolves.toBeNull();
    await expect(signIn("leaving@example.test")).rejects.toThrow(/EMAIL_NOT_FOUND|INVALID/);
    // The old token is still unexpired: it must not bring the account back.
    await expect(client(person.token).resume.list.query()).rejects.toMatchObject(code("UNAUTHORIZED"));
    await expect(getStore().get("users", person.uid)).resolves.toBeNull();
    await expect(client(keeper.token).resume.list.query()).resolves.toHaveLength(1);
  });
});
