import { describe, expect, it } from "vitest";
import { clockSince, formSteps } from "./formSteps";

describe("the steps of a form", () => {
  it("starts at the page, before our browser has said anything", () => {
    expect(formSteps({ progress: null, submit: false }).map(s => s.state)).toEqual(["now", "later", "later", "later", "later"]);
  });
  it("counts answers only when the form was read", () => {
    expect(formSteps({ progress: { step: "answers", done: 6, total: 9 }, submit: true })[2]).toEqual({ label: "Answering the questions, 6 of 9", state: "now" });
    expect(formSteps({ progress: { step: "answers" }, submit: true })[2].label).toBe("Answering the questions");
  });
  it("says who sends it", () => {
    expect(formSteps({ progress: { step: "cv" }, submit: false })[4].label).toBe("You look, then send");
    expect(formSteps({ progress: { step: "cv" }, submit: true })[4].label).toBe("Send it, and keep the proof");
  });
  it("shows real seconds", () => {
    expect(clockSince("2027-01-02T10:00:00Z", Date.parse("2027-01-02T10:01:09.900Z"))).toBe("1:09");
    expect(clockSince("2027-01-02T10:00:05Z", Date.parse("2027-01-02T10:00:00Z"))).toBe("0:00");
  });
});
