import { describe, expect, it } from "vitest";
import { axisTicks, labelledDays } from "./adminChart";

describe("chart axes", () => {
  it("steps in round numbers past the largest value", () => {
    expect(axisTicks(7, true)).toEqual([0, 2, 4, 6, 8]);
    expect(axisTicks(49900, false)).toEqual([0, 20000, 40000, 60000]);
    expect(axisTicks(0.03, false)).toEqual([0, 0.01, 0.02, 0.03]);
  });
  it("never splits a count or draws an empty axis", () => {
    expect(axisTicks(1, true)).toEqual([0, 1]);
    expect(axisTicks(0, true)).toEqual([0, 1]);
  });
  it("names the last day and keeps the rest apart", () => {
    expect(labelledDays(7, 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(labelledDays(28, 5)).toEqual([3, 9, 15, 21, 27]);
    expect(labelledDays(1, 5)).toEqual([0]);
  });
});
