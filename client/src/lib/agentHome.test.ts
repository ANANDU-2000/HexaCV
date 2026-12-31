import { describe, expect, it } from "vitest";
import { dayAndTime, headline, untilText, whenParts } from "./agentHome";

const now = new Date("2026-12-26T07:30:00Z"); // 1:00 PM in India
const base = { sent: 0, needYou: 0, found: 12, suitable: 4, zone: "Asia/Kolkata", now };

describe("the top of Home", () => {
  it("says what went out and what goes next", () => {
    const said = headline({ ...base, sent: 2, next: "2026-12-26T09:10:00Z" });
    expect(said.lead).toBe("2 applications went out today.");
    expect(said.next).toMatch(/^The next goes at 2:40/);
  });

  it("says plainly when nothing was suitable or nothing was found", () => {
    expect(headline({ ...base, suitable: 0 })).toEqual({ lead: "Nothing suitable right now,", next: "so nothing was sent." });
    expect(headline({ ...base, found: 0, suitable: 0 })).toEqual({ lead: "No new jobs for your roles yet." });
  });

  it("puts the day in front of a time that isn't today", () => {
    expect(dayAndTime("2026-12-28T04:00:00Z", "Asia/Kolkata", now)).toMatch(/^Mon 9:30/);
  });

  it("names near days and says how long is left", () => {
    expect(whenParts("2026-12-26T09:10:00Z", "Asia/Kolkata", now)[1]).toBe("Today");
    expect(whenParts("2026-12-26T20:00:00Z", "Asia/Kolkata", now)[1]).toBe("Tomorrow");
    expect(whenParts("2026-12-25T08:00:00Z", "Asia/Kolkata", now)[1]).toBe("Yesterday");
    expect(whenParts("2026-12-12T08:00:00Z", "Asia/Kolkata", now)[1]).toBe("12 Dec");
    expect(untilText("2026-12-26T07:48:00Z", now)).toBe("goes in 18 minutes");
    expect(untilText("2026-12-26T07:29:00Z", now)).toBe("goes any minute");
    expect(untilText("2026-12-27T04:00:00Z", now)).toBe("goes in 21 hours");
  });
});
