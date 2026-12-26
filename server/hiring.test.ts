import { beforeEach, describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { resetStoreForTests } from "./store";

const context = (id: string) =>
  ({ user: { id, role: "user", name: "T", email: "t@example.test" }, req: {}, res: {} }) as unknown as TrpcContext;

const text =
  "We are hiring: React Developer at Acme Labs, Bengaluru. Freshers welcome.\n" +
  "Send your resume to jobs@acmelabs.in. For accommodation requests write to access@acmelabs.in.";
const post = { text, title: "React Developer", company: "Acme Labs", location: "Bengaluru" };

describe("hiring posts", () => {
  beforeEach(() => resetStoreForTests());

  it("reads a post without inventing anything", async () => {
    const found = await appRouter.createCaller(context("a")).hiring.analyze({ text });
    expect(found.route).toBe("email");
    expect(found.emails.map(e => e.email)).toEqual(["jobs@acmelabs.in"]);
    expect(found.title).toBe("React Developer");
    expect(found.location).toBe("Bengaluru");
    expect(found.freshers).toBe(true);
    expect(found.deadline).toBe("");
  });

  it("records where the address came from and refuses the wrong ones", async () => {
    const me = appRouter.createCaller(context("a"));
    await expect(me.hiring.save({ ...post, email: "jobs@acmelabs.in" })).resolves.toMatchObject({ emailSource: "post" });
    await expect(me.hiring.save({ ...post, email: "boss@acmelabs.in" })).rejects.toThrow(/Confirm/);
    await expect(me.hiring.save({ ...post, email: "boss@acmelabs.in", confirmEmail: true })).resolves.toMatchObject({ emailSource: "added" });
    await expect(me.hiring.save({ ...post, email: "access@acmelabs.in", confirmEmail: true })).rejects.toThrow(/accessibility/);
    await expect(me.hiring.save({ ...post, email: "noreply@acmelabs.in", confirmEmail: true })).rejects.toThrow();
  });

  it("keeps posts private to their owner", async () => {
    const saved = await appRouter.createCaller(context("a")).hiring.save(post);
    const other = appRouter.createCaller(context("b"));
    expect(await other.hiring.list()).toEqual([]);
    await other.hiring.remove({ id: saved.id });
    expect(await appRouter.createCaller(context("a")).hiring.list()).toHaveLength(1);
  });
});
