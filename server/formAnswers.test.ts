import { describe, expect, it } from "vitest";
import { formAnswers, type FormContext } from "@shared/formAnswers";
import { detailsFrom } from "@shared/details";
import { placeOf } from "@shared/suggestProfile";

const told = { workIndia: "Yes", needsVisa: "No", office: "Yes", shifts: "No", relocate: "Yes", english: "Good", pastCompanies: "None", privacyOk: "Yes", surveyOk: "Yes", country: "India", noticePeriod: "30 days", degree: "BCA", website: "https://asha.dev", currentCompany: "Zedwork" };
const context: FormContext = { company: "Acme Software Pvt Ltd", employers: ["Zedwork"], inIndia: true, placeOk: true };
/** What the form would be told: the first pattern that fits, as the page does it. */
const said = (label: string, details: Record<string, string> = told, over: Partial<FormContext> = {}) =>
  formAnswers(details, { ...context, ...over }).find(a => new RegExp(a.match).test(label.toLowerCase().slice(0, 140)))?.value;

describe("answers to common form questions", () => {
  it("gives notice in days and both halves of a pay question", () => {
    expect(said("Notice Period (in days)")).toBe("30");
    expect(said("Notice Period (in days)", { ...told, noticePeriod: "Immediately" })).toBe("0");
    expect(said("What is your notice period?")).toBe("30 days");
    const pay = { ...told, currentCtc: "0", expectedCtc: "4 LPA" };
    expect(said("What is your current CTC? And what is your expected CTC?", pay)).toBe("Current: 0. Expected: 4 LPA.");
    expect(said("What is your current CTC?", pay)).toBe("0");
    expect(said("What is your expected CTC?", pay)).toBe("4 LPA");
  });

  it("knows the right to work and the visa question, for India only", () => {
    expect(said("Are you legally authorized to work in the country in which you are applying?")).toBe("Yes");
    expect(said("Do you now or will you in the future require sponsorship for an employment visa?")).toBe("No");
    expect(said("Are you legally authorized to work in the United States?")).toBeUndefined();
    expect(said("Will you require visa sponsorship to work in the UK?")).toBeUndefined();
    expect(said("Are you authorized to work without sponsorship?")).toBeUndefined();
    expect(said("Do you require visa sponsorship?", told, { inIndia: false })).toBeUndefined();
  });

  it("says they never worked there only when nothing looks like it", () => {
    const asks = "Have you previously worked at Acme?";
    expect(said(asks)).toBe("No");
    expect(said(asks, told, { employers: ["ACME India"] })).toBeUndefined();
    expect(said(asks, { ...told, pastCompanies: "Acme, Beta" })).toBeUndefined();
    // They haven't said that their list is whole.
    expect(said(asks, { ...told, pastCompanies: "" })).toBeUndefined();
    expect(said("Have you ever worked at Acme or any of its subsidiaries?")).toBeUndefined();
    expect(said("Have you ever worked at Acme or any of its subsidiaries?", { ...told, currentCompany: "" }, { employers: [] })).toBe("No");
    expect(said("Do you have a personal relationship with a current Acme employee?")).toBeUndefined();
    expect(said("Have you previously worked in sales?")).toBeUndefined();
  });

  it("says yes to an office only where they would live", () => {
    const asks = "Are you willing to work from our office in Bengaluru?";
    expect(said(asks)).toBe("Yes");
    expect(said(asks, told, { placeOk: false })).toBeUndefined();
    expect(said(asks, { ...told, office: "No" }, { placeOk: false })).toBe("No");
    expect(said("Are you ok to work in night shift - 8pm to 5am?")).toBe("No");
    expect(said("Have you worked in a night shift environment before?")).toBeUndefined();
  });

  it("accepts a privacy notice, and nothing that comes with it", () => {
    expect(said("I have read the Candidate Privacy Notice")).toBe("Yes");
    for (const label of ["I agree to the privacy policy and to marketing emails", "Keep my personal data for future roles", "I accept the privacy notice and arbitration agreement", "I agree to receive WhatsApp messages"]) {
      expect(said(label)).toBeUndefined();
    }
    expect(said("Privacy policy", { ...told, privacyOk: "No" })).toBeUndefined();
  });

  it("never tells a form a gender, and asks when they want to be asked", () => {
    expect(said("Gender")).toBe("Prefer not");
    expect(said("Gender", { ...told, surveyOk: "No" })).toBeUndefined();
    expect(formAnswers(told, context).find(a => a.value === "Prefer not")?.choice).toBe(true);
  });

  it("leaves legal questions that only look familiar", () => {
    expect(said("Do you have a non-compete or notice period agreement?")).toBeUndefined();
    expect(said("Are you subject to any agreements with your current employer?")).toBeUndefined();
    expect(said("Have you interviewed with any of our portfolio companies?")).toBeUndefined();
    expect(said("How good is your English level?")).toBe("Good");
    expect(said("Are you fluent in English?")).toBe("No");
    expect(said("How did you hear about this job?")).toBe("HexaCV");
  });

  it("knows the state and country of a city it knows, and guesses no other", () => {
    expect(placeOf("cochin")).toEqual({ city: "Kochi", state: "Kerala", country: "India" });
    expect(placeOf("Dubai")).toBeUndefined();
    expect(placeOf("Salem")).toBeUndefined();
  });

  it("reads studies and state from the CV", () => {
    const sections = [
      { id: "h", type: "header", order: 1, visible: true, content: { header: { name: "Asha", email: "", phone: "+91 9000000000", location: "Kochi", links: [] } } },
      { id: "e", type: "education", order: 2, visible: true, content: { educations: [
        { id: "1", institution: "School", degree: "Plus Two", field: "", graduationDate: "2020" },
        { id: "2", institution: "CUSAT", degree: "BCA", field: "", graduationDate: "2020 - 2023" },
      ] } },
    ] as unknown as Parameters<typeof detailsFrom>[0];
    expect(detailsFrom(sections, {}, 0)).toMatchObject({ state: "Kerala", degree: "BCA", college: "CUSAT", gradYear: "2023" });
  });
});
