/** The words at the top of Home, and how its times read. */
export const timeOf = (iso: string, timeZone: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone });

const day = (at: Date, timeZone: string) => at.toLocaleDateString("en-CA", { timeZone });

/** Just the time today, with the day in front otherwise. */
export function dayAndTime(iso: string, timeZone: string, now: Date): string {
  const at = new Date(iso);
  const time = timeOf(iso, timeZone);
  return day(at, timeZone) === day(now, timeZone) ? time : `${at.toLocaleDateString("en-IN", { weekday: "short", timeZone })} ${time}`;
}

type Day = {
  sent: number;
  /** When the next email goes, if one is waiting. */
  next?: string;
  needYou: number;
  found: number;
  suitable: number;
  zone: string;
  now: Date;
};

export function headline({ sent, next, needYou, found, suitable, zone, now }: Day): { lead: string; next?: string } {
  const when = next && dayAndTime(next, zone, now);
  if (sent) {
    const lead = `${sent} ${sent === 1 ? "application" : "applications"} went out today.`;
    return { lead, next: when ? `The next goes at ${when}.` : undefined };
  }
  if (when) return { lead: "Your next application is ready.", next: `It goes at ${when}.` };
  if (needYou) return { lead: "Nothing has gone yet.", next: `${needYou} ${needYou === 1 ? "job needs" : "jobs need"} you.` };
  if (!found) return { lead: "No new jobs for your roles yet." };
  if (!suitable) return { lead: "Nothing suitable right now,", next: "so nothing was sent." };
  return { lead: "Nothing is waiting to go.", next: "The agent checks every few minutes." };
}
