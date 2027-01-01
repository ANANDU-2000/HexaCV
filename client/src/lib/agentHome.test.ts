import { describe, expect, it } from "vitest";
import { countdown, dayAndTime, greeting, shortCompany, shortPlace, whenParts } from "./agentHome";

const now = new Date("2026-12-26T07:30:00Z"); // 1:00 PM in India

describe("the top of Home", () => {
  it("counts down in digits inside an hour, then in words", () => {
    const wait = (iso: string) => countdown(iso, now, "Asia/Kolkata");
    expect(wait("2026-12-26T07:34:31Z")).toEqual({ big: "04:31", kind: "left" });
    expect(wait("2026-12-26T09:40:00Z")).toEqual({ big: "2 h 10 min", kind: "left" });
    expect(wait("2026-12-28T04:00:00Z").big).toMatch(/^Mon 9:30/);
    expect(wait("2026-12-26T07:29:00Z")).toEqual({ big: "Any moment", kind: "due" });
  });

  it("drops legal endings and long addresses", () => {
    expect(["CodeDesign Technologies Pvt Ltd", "Thomsun Infocare LLP", "iCodeBees Private Limited", "Inspite Technologies Pvt.Ltd", "Woxro", "Zoho"].map(shortCompany)).toEqual([
      "CodeDesign Technologies", "Thomsun Infocare", "iCodeBees", "Inspite Technologies", "Woxro", "Zoho",
    ]);
    expect(shortPlace("Infopark Kochi Phase 1, Kerala, India")).toBe("Infopark Kochi");
    expect(shortPlace(null)).toBeNull();
  });

  it("greets the new year for two weeks only", () => {
    expect(greeting("Asha", new Date(2027, 0, 1))).toBe("Hello 2027, Asha");
    expect(greeting("Asha", new Date(2027, 0, 15))).toBe("Hi, Asha");
    expect(greeting("", new Date(2027, 1, 1))).toBe("Home");
  });

  it("puts the day in front of a time that isn't today", () => {
    expect(dayAndTime("2026-12-28T04:00:00Z", "Asia/Kolkata", now)).toMatch(/^Mon 9:30/);
  });

  it("names near days", () => {
    expect(whenParts("2026-12-26T09:10:00Z", "Asia/Kolkata", now)[1]).toBe("Today");
    expect(whenParts("2026-12-26T20:00:00Z", "Asia/Kolkata", now)[1]).toBe("Tomorrow");
    expect(whenParts("2026-12-25T08:00:00Z", "Asia/Kolkata", now)[1]).toBe("Yesterday");
    expect(whenParts("2026-12-12T08:00:00Z", "Asia/Kolkata", now)[1]).toBe("12 Dec");
  });
});
