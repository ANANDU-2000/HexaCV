import { describe, expect, it } from "vitest";
import { passes, sentTotals, siftChoices, stepsOf, type Facts } from "./desk";

const job = (title: string, location: string | null, way: Facts["way"] = "email"): Facts => ({ title, company: "Acme", location, way });

describe("narrowing the list", () => {
  const all = [job("React Developer", "Infopark Kochi, Kerala"), job("Frontend Developer", "Infopark Kochi, India", "form"), job("Sales Executive", "Bengaluru, India"), job("Chef", null)];
  it("offers what is there, the most common first", () => {
    const c = siftChoices(all);
    expect(c.role).toEqual([["Software", 2], ["Other", 1], ["Sales", 1]]);
    expect(c.place[0]).toEqual(["Infopark Kochi", 2]);
    expect(siftChoices([all[0]]).role).toEqual([]);
  });
  it("keeps only what fits every choice", () => {
    expect(all.filter(f => passes(f, { role: "Software", way: "form" }))).toEqual([all[1]]);
    expect(all.filter(f => passes(f, {}))).toHaveLength(4);
    expect(all.filter(f => passes(f, { place: "Bengaluru" }))).toEqual([all[2]]);
  });
});

describe("steps of one application", () => {
  const states = (...args: Parameters<typeof stepsOf>) => stepsOf(...args).map(s => `${s.label}:${s.state}`);
  it("says only what has happened", () => {
    expect(states({ item: { status: "scheduled" }, app: { status: "ready", fitted: true, subject: "Hi" }, when: "9 am" })).toEqual(["CV fitted:done", "Email written:done", "9 am:now", "Reply:later"]);
    expect(states({ item: { status: "scheduled" }, app: { status: "ready", fitted: false, subject: null } })[0]).toBe("CV fitted:now");
    expect(states({ item: { status: "sent" }, app: { status: "applied", fitted: true, subject: "Hi" } })).toEqual(["CV fitted:done", "Email written:done", "Sent:done", "Reply:later"]);
    expect(states({ app: { status: "interview", fitted: true, subject: null } })).toEqual(["CV fitted:done", "Sent:done", "Reply:done"]);
    expect(states({ app: { status: "ready", fitted: true, subject: null } })[1]).toBe("You send it:now");
  });
});

it("counts what went out today, since Monday and this month", () => {
  // Wednesday 6 January 2027, 10 in the morning in India.
  const now = new Date("2027-01-06T04:30:00Z");
  const times = ["2027-01-06T03:00:00Z", "2027-01-05T19:00:00Z", "2027-01-04T05:00:00Z", "2027-01-03T05:00:00Z", "2026-12-30T05:00:00Z", null];
  expect(sentTotals(times, now, "Asia/Kolkata")).toEqual({ today: 2, week: 3, month: 4 });
});
