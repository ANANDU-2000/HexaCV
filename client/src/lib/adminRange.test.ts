import { describe, expect, it } from "vitest";
import { rangeFrom } from "./adminRange";

const now = new Date("2027-01-01T20:00:00.000Z"); // 2 January in India

describe("rangeFrom", () => {
  it("counts presets back from today in India", () => {
    expect(rangeFrom("7", null, null, now)).toMatchObject({ start: "2026-12-27", end: "2027-01-02", days: 7, from: "2026-12-26T18:30:00.000Z" });
    expect(rangeFrom("today", null, null, now)).toMatchObject({ start: "2027-01-02", end: "2027-01-02", days: 1 });
  });
  it("falls back to 28 days", () => {
    expect(rangeFrom("nonsense", null, null, now)).toMatchObject({ id: "28", days: 28 });
  });
  it("includes both ends of custom dates", () => {
    expect(rangeFrom("custom", "2026-12-01", "2026-12-31", now)).toMatchObject({ days: 31 });
  });
  it("explains dates that can't be used", () => {
    expect(rangeFrom("custom", "2026-12-02", "2026-12-01", now)).toHaveProperty("problem");
    expect(rangeFrom("custom", "2024-01-01", "2026-12-01", now)).toMatchObject({ problem: "Pick a year or less." });
    expect(rangeFrom("custom", "2026-13-45", "2026-12-01", now)).toMatchObject({ problem: "Pick two real dates." });
  });
});
