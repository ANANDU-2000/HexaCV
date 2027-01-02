/** One line for each application on Home, whether it goes by email, on a form or by hand. */
import { needsAttention, localToday, type Attention } from "@/lib/today";
import type { ApplicationSummary } from "@shared/applications";
import type { AutomationRule, AutomationSettings, QueueItem } from "@shared/automation";

export type Show = "all" | "next" | "you" | "sent";
export const asShow = (value: string | null): Show => (value === "next" || value === "you" || value === "sent" ? value : "all");

export type Entry<T extends QueueItem> = { id: string; group: "next" | "you" | "sent" | "closed"; at: string } & (
  | { item: T; about?: ApplicationSummary; app?: undefined; kind?: undefined }
  | { app: ApplicationSummary; kind?: Attention["kind"]; item?: undefined }
);

/** Further along than the email itself says. */
const MOVED_ON = ["replied", "interview", "offer", "rejected", "withdrawn"];

/** Forms our browser has, and whether it is in one now. */
export type Forms = { applicationId: string; live: unknown; stop?: string | null }[];

/** Never two lines for one application: the email's line until the application itself has more to say. */
export function homeLog<T extends QueueItem>(items: T[], apps: ApplicationSummary[], today = localToday(), forms: Forms = []): Entry<T>[] {
  const running = new Set(forms.filter(f => f.live).map(f => f.applicationId));
  const shut = new Set(forms.filter(f => f.stop === "closed").map(f => f.applicationId));
  const attention = new Map(needsAttention(apps, today).map(a => [a.app.id, a.kind]));
  const byId = new Map(apps.map(a => [a.id, a]));
  const shown = new Set<string>();
  /** Auto Apply dropped these, or the person took them out of the line, so they ask for nothing. */
  const dropped = new Set(items.filter(i => i.status === "cancelled" && !i.manual).map(i => i.applicationId));

  const mail = items.flatMap((item): Entry<T>[] => {
    if (item.status === "cancelled") return [];
    const app = byId.get(item.applicationId);
    const kind = attention.get(item.applicationId);
    if (item.status === "sent" && !item.bouncedAt && app && (MOVED_ON.includes(app.status) || kind === "interview" || kind === "follow-up")) return [];
    shown.add(item.applicationId);
    const group = item.status === "sent" ? "sent" : item.status === "scheduled" || item.status === "sending" ? "next" : "you";
    return [{ id: item.id, group, at: item.sentAt ?? item.scheduledAt, item, about: app }];
  });

  const rest = apps
    .filter(app => !shown.has(app.id))
    .map((app): Entry<T> => {
      // Hexa is in this form now, so it asks for nothing.
      if (running.has(app.id)) return { id: app.id, group: "next", at: app.updatedAt, app };
      const due = attention.get(app.id);
      // The company took the job down, so there is nothing left to do.
      if (shut.has(app.id) && (due === "ready" || due === "draft")) return { id: app.id, group: "closed", at: app.updatedAt, app };
      const kind = dropped.has(app.id) && (due === "ready" || due === "draft") ? undefined : due;
      const closed = !["applied", "replied", "interview", "offer"].includes(app.status);
      return { id: app.id, group: kind ? "you" : closed ? "closed" : "sent", at: app.appliedAt ?? app.updatedAt, app, kind };
    });

  const urgent = (e: Entry<T>) => (e.item ? (e.item.status === "failed" ? 0 : 1) : e.kind === "interview" || e.kind === "follow-up" ? 2 : 3);
  const rank = { next: 1, you: 0, sent: 2, closed: 3 };
  return [...mail, ...rest].sort(
    (a, b) =>
      rank[a.group] - rank[b.group] ||
      (a.group === "you" ? urgent(a) - urgent(b) : 0) ||
      (a.group === "next" ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at))
  );
}

type Sending<T> = { items: T[]; byHand: unknown[]; rule: Pick<AutomationRule, "safeMode" | "status">; settings: Pick<AutomationSettings, "forceSafeMode"> };

/** Tests while testing, real emails once live. Never both. */
export const inThisMode = <T extends QueueItem>({ items, rule, settings }: Sending<T>) => items.filter(i => i.test === (rule.safeMode || settings.forceSafeMode));

/** The same number on Home and on its menu button. */
export const waitingOnYou = <T extends QueueItem>(data: Sending<T>, apps: ApplicationSummary[], forms?: Forms) =>
  homeLog(data.rule.status === "off" ? data.items : inThisMode(data), apps, undefined, forms).filter(e => e.group === "you").length + (data.rule.status === "off" ? 0 : data.byHand.length);

/** What fixes the reason Auto Apply gives for stopping. Null when only waiting helps. */
export function noteFix(note: string): { kind: "link"; href: string; label: string } | { kind: "gmail" | "retry"; label: string } | null {
  if (/needs a pass|sends left/i.test(note)) return { kind: "link", href: "/pricing", label: "See passes" };
  if (/connect gmail|gmail.*(again|access)/i.test(note)) return { kind: "gmail", label: "Connect Gmail" };
  if (/years of experience/i.test(note)) return { kind: "link", href: "/profile", label: "Add it" };
  if (/sample CV|no name or email/i.test(note)) return { kind: "link", href: "/cv", label: "Open My CV" };
  if (/emails allowed in 30 days/i.test(note)) return { kind: "link", href: "/auto-apply#more", label: "Change the limit" };
  if (/AI allowance|AI limit|for everyone right now/i.test(note)) return null;
  return { kind: "retry", label: "Try again" };
}
