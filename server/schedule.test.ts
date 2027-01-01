import { describe, expect, it } from "vitest";
import { companyDomain, isDomain, siteOf } from "@shared/brand";
import { clock, sendGap } from "@shared/automation";
import { nextFreeSlot } from "./automation/time";
import { fetchLogo } from "./logo";

const DAY = { startTime: "09:00", endTime: "18:00", timezone: "Asia/Kolkata" };
const ist = (day: number, time: string) => new Date(`2027-01-0${day}T${time}:00+05:30`);

describe("send times", () => {
  it("keeps emails apart and never shows two with one time", () => {
    const taken: Date[] = [];
    for (let i = 0; i < 4; i++) taken.push(nextFreeSlot(ist(4, "09:02"), DAY, taken, 6));
    expect(taken).toEqual([ist(4, "09:05"), ist(4, "09:25"), ist(4, "09:45"), ist(4, "10:05")]);
  });

  it("moves to the next day once the day is full or over", () => {
    expect(nextFreeSlot(ist(4, "10:00"), DAY, [ist(4, "09:00"), ist(4, "09:20")], 2)).toEqual(ist(5, "09:00"));
    expect(nextFreeSlot(ist(4, "19:00"), DAY, [], 5)).toEqual(ist(5, "09:00"));
  });

  it("fits a full day's emails into short hours", () => {
    const short = { ...DAY, startTime: "08:00", endTime: "09:00" };
    expect(sendGap(short, 10)).toBe(5);
    const taken: Date[] = [];
    for (let i = 0; i < 10; i++) taken.push(nextFreeSlot(ist(4, "07:00"), short, taken, 10));
    expect(new Set(taken.map(String)).size).toBe(10);
    expect(taken.every(at => at >= ist(4, "08:00") && at < ist(4, "09:00"))).toBe(true);
  });

  it("says a time the way people do", () => {
    expect([clock("09:00"), clock("17:30"), clock("00:00"), clock("12:00")]).toEqual(["9 am", "5:30 pm", "12 am", "12 pm"]);
  });
});

describe("whose logo", () => {
  it("uses the company's own email or site, never a shared one", () => {
    expect(companyDomain({ company: "Aabasoft", email: "hr@aabasoft.com" })).toBe("aabasoft.com");
    expect(companyDomain({ company: "Small Co", email: "smallco@gmail.com", url: "https://infopark.in/job/1" })).toBeNull();
    expect(companyDomain({ company: "Paytm", url: "https://jobs.lever.co/paytm/1" })).toBe("paytm.com");
    expect(companyDomain({ company: "Unknown", url: "https://jobs.lever.co/unknown/1" })).toBeNull();
  });

  it("names a job site only when the job came from it", () => {
    expect(siteOf("https://www.naukri.com/job/1")?.name).toBe("Naukri");
    expect(siteOf("https://in.indeed.com/viewjob")?.name).toBe("Indeed");
    expect(siteOf("https://notnaukri.com/job")).toBeNull();
    expect(siteOf(null, "Infopark")?.domain).toBe("infopark.in");
    expect(siteOf("https://aabasoft.com/careers")).toBeNull();
  });

  it("fetches only real domains and only pictures", async () => {
    const asked: string[] = [];
    const answer = (type: string, status = 200) => async (url: string) => {
      asked.push(url);
      return new Response(Buffer.from("x"), { status, headers: { "content-type": type } });
    };
    for (const bad of ["localhost", "127.0.0.1", "a.com/../b", "a.com&x=1", "10.0.0.1:80"]) {
      expect(isDomain(bad)).toBe(false);
      expect(await fetchLogo(bad, answer("image/png"))).toBeNull();
    }
    expect(asked).toEqual([]);
    expect(await fetchLogo("aabasoft.com", answer("image/png"))).toMatchObject({ type: "image/png" });
    expect(await fetchLogo("aabasoft.com", answer("image/svg+xml"))).toBeNull();
    expect(await fetchLogo("aabasoft.com", answer("image/png", 404))).toBeNull();
  });
});

describe("Monday to Friday", () => {
  const hours = { startTime: "08:00", endTime: "11:00", timezone: "Asia/Kolkata", weekdaysOnly: true };
  // Friday 8 January 2027, 10:50 in India.
  const friday = new Date("2027-01-08T05:20:00Z");
  it("goes from Friday to Monday", async () => {
    const { inWindow, nextFreeSlot } = await import("./automation/time");
    expect(inWindow(new Date("2027-01-09T04:00:00Z"), hours)).toBe(false);
    expect(nextFreeSlot(friday, hours, [friday], 5).toISOString()).toBe("2027-01-11T02:30:00.000Z");
    expect(nextFreeSlot(friday, { ...hours, weekdaysOnly: false }, [friday], 5).toISOString()).toBe("2027-01-09T02:30:00.000Z");
  });
});
