import type { ApplicationStatus, ApplicationSummary } from "@shared/applications";
import type { QueueItem, QueueStatus } from "@shared/automation";
import { describe, expect, it } from "vitest";
import { homeLog, noteFix } from "./homeLog";

const at = "2027-01-01T04:00:00.000Z";
const app = (id: string, status: ApplicationStatus, more: Partial<ApplicationSummary> = {}) =>
  ({ id, status, followUpDate: null, appliedAt: null, updatedAt: at, title: "Developer", company: id, ...more }) as ApplicationSummary;
const mail = (applicationId: string, status: QueueStatus, more: Partial<QueueItem> = {}) =>
  ({ id: `m-${applicationId}`, applicationId, status, scheduledAt: at, sentAt: null, ...more }) as QueueItem;
const log = (items: QueueItem[], apps: ApplicationSummary[]) => homeLog(items, apps, "2027-01-01").map(e => [e.id, e.group]);

describe("homeLog", () => {
  it("gives each application one line, what needs the person first", () => {
    expect(
      log(
        [mail("a", "scheduled"), mail("b", "sent", { sentAt: at }), mail("c", "failed")],
        [app("a", "ready"), app("b", "applied"), app("c", "ready"), app("d", "draft"), app("e", "rejected"), app("f", "applied")]
      )
    ).toEqual([["m-c", "you"], ["d", "you"], ["m-a", "next"], ["m-b", "sent"], ["f", "sent"], ["e", "closed"]]);
  });

  it("lets the application take over once there is a reply, an interview or a follow-up", () => {
    const sent = [mail("a", "sent", { sentAt: at }), mail("b", "sent", { sentAt: at })];
    expect(log(sent, [app("a", "replied"), app("b", "applied", { followUpDate: "2026-12-30" })])).toEqual([["b", "you"], ["a", "sent"]]);
  });

  it("asks again only when the person cancelled an email of their own", () => {
    expect(log([mail("a", "cancelled", { manual: true }), mail("b", "cancelled")], [app("a", "ready"), app("b", "ready")])).toEqual([["a", "you"], ["b", "closed"]]);
  });

  it("asks nothing for a job the company closed, and still asks for one that only stopped", () => {
    const forms = [{ applicationId: "a", live: null, stop: "closed" }, { applicationId: "b", live: null, stop: "captcha" }];
    expect(homeLog([], [app("a", "ready"), app("b", "ready")], "2027-01-01", forms).map(e => [e.id, e.group])).toEqual([["b", "you"], ["a", "closed"]]);
  });
});

describe("noteFix", () => {
  it("offers what really fixes each reason", () => {
    const fix = (note: string) => {
      const f = noteFix(note);
      return f && (f.kind === "link" ? f.href : f.kind);
    };
    expect(fix("Your free applications are used. Auto Apply needs a pass to keep going.")).toBe("/pricing");
    expect(fix("Your pass has no Auto Apply sends left. Buy another pass to keep going; any you don't use carry over.")).toBe("/pricing");
    expect(fix("Connect Gmail again.")).toBe("gmail");
    expect(fix("Add your years of experience to your profile.")).toBe("/profile");
    expect(fix("This is a sample CV, not yours. Add your own in My CV, then start this application again.")).toBe("/cv");
    expect(fix("AppSaas: Couldn't write the draft. Try again.")).toBe("retry");
    expect(fix("You've used your AI allowance for the last 30 days. It frees up as older use drops off.")).toBeNull();
    expect(fix("Today's AI limit is used up. It starts again at 5:30 am India time.")).toBeNull();
  });
});
