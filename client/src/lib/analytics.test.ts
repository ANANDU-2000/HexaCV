import { describe, expect, it } from "vitest";
import { cleanLocation, cleanPath, mutationEvent } from "./analytics";

describe("what analytics is told", () => {
  it("removes record ids from paths", () => {
    expect(cleanPath("/jobs/72be05305ca987c8")).toBe("/jobs/:id");
    expect(cleanPath("/applications/V1StGXR8_Z5j")).toBe("/applications/:id");
    expect(cleanPath("/jobs")).toBe("/jobs");
    expect(cleanPath("/resume-for-freshers")).toBe("/resume-for-freshers");
  });

  it("drops searches and ids from the address but keeps campaign tags", () => {
    expect(cleanLocation("https://x.test", "/jobs", "?q=asha%40mail.com&city=Pune")).toBe("https://x.test/jobs");
    expect(cleanLocation("https://x.test", "/", "?utm_source=li&redirect=%2Fa&utm_campaign=dec")).toBe(
      "https://x.test/?utm_source=li&utm_campaign=dec"
    );
  });

  it("names finished actions and ignores the rest", () => {
    expect(mutationEvent("resume.parse")?.name).toBe("cv_upload");
    expect(mutationEvent("ai.generateCoverLetter")).toEqual({ name: "ai_generate", params: { kind: "generateCoverLetter" } });
    expect(mutationEvent("ai.calculateScore")).toBeNull();
    expect(mutationEvent("admin.setUserRole")).toBeNull();
  });
});
