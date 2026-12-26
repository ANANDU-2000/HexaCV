import { describe, expect, it } from "vitest";
import { sectionFor } from "./nav";

describe("sectionFor", () => {
  it("keeps a page under its main section", () => {
    expect(sectionFor("/dashboard")).toBe("today");
    expect(sectionFor("/jobs/abc?city=Pune")).toBe("jobs");
    expect(sectionFor("/apply/new?job=abc")).toBe("applications");
    expect(sectionFor("/applications/x1")).toBe("applications");
    expect(sectionFor("/cv")).toBe("cv");
    expect(sectionFor("/builder/upload")).toBe("cv");
    expect(sectionFor("/dashboard/ats")).toBe("cv");
    expect(sectionFor("/dashboard/cover-letter")).toBe("cv");
    expect(sectionFor("/dashboard/billing")).toBe("billing");
    expect(sectionFor("/billing/success")).toBe("billing");
    expect(sectionFor("/dashboard/settings")).toBe("settings");
    expect(sectionFor("/admin?tab=users")).toBe("admin");
  });

  it("leaves other pages unmarked", () => {
    expect(sectionFor("/")).toBeNull();
    expect(sectionFor("/pricing")).toBeNull();
    expect(sectionFor("/jobsearch")).toBeNull();
  });
});
