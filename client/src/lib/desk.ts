/** What Home's list can be narrowed by, what each row has been through, and the real totals. */
import { shortPlace } from "@/lib/agentHome";
import type { ApplicationSummary } from "@shared/applications";
import type { QueueItem } from "@shared/automation";
import { roleFamily, type RoleFamily } from "@shared/roles";

export type Facts = { title: string; company: string; location: string | null; way: Way };
export type Way = "email" | "form";
export type Sift = { role?: string; place?: string; way?: Way };

const FAMILY: Record<RoleFamily, string> = {
  testing: "Testing", sales: "Sales", marketing: "Marketing", hr: "HR", accounts: "Accounts", design: "Design",
  data: "Data", content: "Content", teaching: "Teaching", support: "Support", software: "Software",
};
export const WAY_LABEL: Record<Way, string> = { email: "By email", form: "On their site" };

const roleOf = (f: Facts) => {
  const family = roleFamily(f.title);
  return family ? FAMILY[family] : "Other";
};
const placeOf = (f: Facts) => shortPlace(f.location);

export const passes = (f: Facts, sift: Sift) =>
  (!sift.role || roleOf(f) === sift.role) && (!sift.place || placeOf(f) === sift.place) && (!sift.way || f.way === sift.way);

/** The most common values first. One choice alone narrows nothing, so it isn't offered. */
function most(values: (string | null)[], top = 5): [string, number][] {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts.size < 2 ? [] : Array.from(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top);
}

export const siftChoices = (facts: Facts[]) => ({
  role: most(facts.map(roleOf)),
  place: most(facts.map(placeOf)),
  way: most(facts.map(f => f.way)) as [Way, number][],
});

export type Step = { label: string; state: "done" | "now" | "later" };

/** Where one application has got to, from what is saved about it. */
export function stepsOf({ item, app, when }: { item?: Pick<QueueItem, "status">; app?: Pick<ApplicationSummary, "status" | "fitted" | "subject">; when?: string }): Step[] {
  const answered = ["replied", "interview", "offer", "rejected"].includes(app?.status ?? "");
  const sent = item ? item.status === "sent" || answered : answered || app?.status === "applied";
  const going = item?.status === "sending";
  const step = (label: string, done: boolean, now = false): Step => ({ label, state: done ? "done" : now ? "now" : "later" });
  const fitted = !!app?.fitted;
  return [
    step("CV fitted", fitted || sent, !fitted),
    ...(item ? [step("Email written", !!app?.subject || sent, fitted && !app?.subject)] : []),
    step(sent ? "Sent" : going ? "Sending" : item?.status === "scheduled" && when ? when : item ? "Send" : "You send it", sent, going || (!sent && (item ? !!app?.subject : fitted))),
    step("Reply", answered, false),
  ];
}

/** Applications that really went out: today, since Monday, and this month. */
export function sentTotals(times: (string | null | undefined)[], now: Date, timeZone: string) {
  const dayOf = (at: Date) => at.toLocaleDateString("en-CA", { timeZone });
  const today = dayOf(now);
  const monday = new Date(`${today}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const from = monday.toISOString().slice(0, 10);
  const days = times.filter((t): t is string => !!t).map(t => dayOf(new Date(t)));
  return {
    today: days.filter(d => d === today).length,
    week: days.filter(d => d >= from && d <= today).length,
    month: days.filter(d => d.slice(0, 7) === today.slice(0, 7)).length,
  };
}
