import { describe, expect, it } from "vitest";
import type { ApplicationStatus, ApplicationSummary } from "@shared/applications";
import { needsAttention } from "./today";

const app = (id: string, status: ApplicationStatus, followUpDate: string | null = null): ApplicationSummary => ({
  id,
  status,
  followUpDate,
  appliedAt: null,
  updatedAt: "2026-12-01T00:00:00.000Z",
  title: "Developer",
  company: "Example",
});

describe("needsAttention", () => {
  it("lists due follow-ups, then ready, then unfinished applications", () => {
    const list = needsAttention(
      [
        app("draft", "draft"),
        app("ready", "ready"),
        app("due", "applied", "2026-12-20"),
        app("today", "interview", "2026-12-26"),
        app("later", "applied", "2027-01-05"),
        app("closed", "rejected", "2026-12-01"),
        app("no-date", "applied"),
      ],
      "2026-12-26"
    );
    expect(list.map(item => [item.app.id, item.kind])).toEqual([
      ["due", "follow-up"],
      ["today", "follow-up"],
      ["ready", "ready"],
      ["draft", "draft"],
    ]);
  });
});
