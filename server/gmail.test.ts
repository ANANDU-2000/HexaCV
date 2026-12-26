import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { exchangeCode, GmailError, SEND_SCOPE, sendMail, type GmailDeps } from "./gmail/client";
import { connectionStatus, disconnect, finishConnect, getConnection, openSender, receiveCallback, startConnect } from "./gmail/connection";
import { open, seal } from "./gmail/crypto";
import { buildMime } from "./gmail/mime";
import { resetStoreForTests } from "./store";

beforeAll(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("GOOGLE_REDIRECT_URI", "http://localhost:3100/api/gmail/callback");
  vi.stubEnv("TOKEN_ENCRYPTION_KEY", Buffer.alloc(32, 7).toString("base64"));
});
afterAll(() => vi.unstubAllEnvs());
beforeEach(() => resetStoreForTests());

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const idToken = `x.${Buffer.from(JSON.stringify({ email: "asha@gmail.com" })).toString("base64url")}.y`;
const google = (over: Partial<Record<"token" | "send", () => Response>> = {}): GmailDeps => ({
  fetch: vi.fn(async (url: string | URL | Request) => {
    const target = String(url);
    if (target.includes("/token")) {
      return over.token?.() ?? reply(200, { refresh_token: "refresh-1", access_token: "access-1", id_token: idToken, scope: `openid ${SEND_SCOPE}` });
    }
    if (target.includes("/send")) return over.send?.() ?? reply(200, { id: "msg-1" });
    return reply(200, {});
  }) as unknown as typeof fetch,
});

const mail = { to: "jobs@acme.com", subject: "Application", body: "Hello", attachment: { name: "cv.pdf", mimeType: "application/pdf", bytes: Buffer.from("pdf") } };
const connect = async (userId: string) => {
  const state = new URL(await startConnect(userId)).searchParams.get("state")!;
  return finishConnect(userId, await receiveCallback(state, "code", google()));
};

describe("Gmail connection", () => {
  it("asks only to send, and stores the token encrypted", async () => {
    const url = new URL(await startConnect("a"));
    expect(url.searchParams.get("scope")).toBe(`openid email ${SEND_SCOPE}`);
    await connect("a");
    const stored = (await getConnection("a"))!;
    expect(stored.token).not.toContain("refresh-1");
    expect(open(stored.token, "a")).toBe("refresh-1");
    expect(() => open(stored.token, "b")).toThrow();
    expect(await connectionStatus("a")).toMatchObject({ status: "connected", email: "asha@gmail.com" });
  });

  it("uses each state once and only lets the person who started finish", async () => {
    const state = new URL(await startConnect("attacker")).searchParams.get("state")!;
    const ticket = await receiveCallback(state, "code", google());
    await expect(receiveCallback(state, "code", google())).rejects.toThrow(GmailError);
    await expect(finishConnect("victim", ticket)).rejects.toThrow(/didn't match/);
    await expect(finishConnect("attacker", ticket)).rejects.toThrow(/didn't match/);
    expect(await getConnection("attacker")).toBeNull();
  });

  it("refuses a connection without send permission", async () => {
    const deps = google({ token: () => reply(200, { refresh_token: "r", id_token: idToken, scope: "openid email" }) });
    await expect(exchangeCode("code", deps)).rejects.toThrow(/permission/);
  });

  it("marks access that has ended and stops sending", async () => {
    await connect("a");
    const ended = google({ token: () => reply(400, { error: "invalid_grant" }) });
    await expect(openSender("a", ended)).rejects.toMatchObject({ kind: "auth" });
    expect((await connectionStatus("a")).status).toBe("expired");
    await expect(openSender("a", google())).rejects.toMatchObject({ kind: "auth" });
  });

  it("sends and forgets on disconnect", async () => {
    await connect("a");
    const sender = await openSender("a", google());
    await expect(sender.send(mail)).resolves.toEqual({ messageId: "msg-1" });
    await disconnect("a", google());
    expect(await getConnection("a")).toBeNull();
  });

  it.each([
    [429, { error: { message: "slow down" } }, "retry"],
    [403, { error: { message: "User-rate limit exceeded" } }, "retry"],
    [400, { error: { message: "Invalid to header" } }, "refused"],
    [500, { error: { message: "backend" } }, "unknown"],
    [200, {}, "unknown"],
  ])("treats a %i answer as %s", async (status, body, kind) => {
    await expect(sendMail("t", { ...mail, from: "a@gmail.com" }, google({ send: () => reply(status, body) }))).rejects.toMatchObject({ kind });
  });

  it("calls a broken connection unknown, never a failure to retry", async () => {
    const deps = { fetch: vi.fn(async () => Promise.reject(new Error("reset"))) as unknown as typeof fetch };
    await expect(sendMail("t", { ...mail, from: "a@gmail.com" }, deps)).rejects.toMatchObject({ kind: "unknown" });
  });
});

describe("message building", () => {
  it("keeps line breaks out of headers", () => {
    const raw = buildMime({ ...mail, from: "a@gmail.com", subject: "Hi\r\nBcc: spy@evil.com" });
    expect(raw).not.toMatch(/^Bcc:/m);
    expect(() => buildMime({ ...mail, from: "a@gmail.com", to: "x@y.com\r\nBcc: z@e.com" })).toThrow();
    expect(() => buildMime({ ...mail, from: "a@gmail.com", to: "a@b.com,c@d.com" })).toThrow();
  });

  it("round-trips sealed text", () => {
    expect(open(seal("secret", "u"), "u")).toBe("secret");
  });
});
