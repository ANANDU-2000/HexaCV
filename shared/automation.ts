/** Auto Apply: the person's rules, the admin's limits and the send queue. */

export type AutomationStatus = "off" | "active" | "paused";

export type SendRules = {
  resumeId: string;
  dailyLimit: number;
  weeklyLimit: number;
  /** Most emails in any 30 days; the admin's limit still applies. */
  monthlyLimit: number;
  /** "HH:mm" in the person's time zone. */
  startTime: string;
  endTime: string;
  timezone: string;
  /** Nothing goes on Saturday or Sunday. */
  weekdaysOnly?: boolean;
  /** While on, every email goes to the person's own inbox. */
  safeMode: boolean;
};

export type AutomationRule = SendRules & {
  status: AutomationStatus;
  /** When the person authorised automatic sending. */
  consentAt: string | null;
  /** When the person confirmed the roles and places in setup. */
  confirmedAt: string | null;
  /** When they last chose which CV to use, or kept the one they had. */
  cvAskedAt?: string | null;
  /** When they last answered "Anything new?", and whether they want it weekly. */
  newsAt?: string | null;
  newsWeekly?: boolean;
  /** "Nothing more today": the day, in the person's time zone. It starts again by itself after it. */
  quietDay?: string | null;
  /** Why nothing is happening, when that is so. */
  note: string | null;
  updatedAt: string;
};

export const DEFAULT_RULE: AutomationRule = {
  resumeId: "",
  dailyLimit: 3,
  weeklyLimit: 10,
  monthlyLimit: 600,
  startTime: "09:00",
  endTime: "18:00",
  timezone: "Asia/Kolkata",
  safeMode: true,
  status: "off",
  consentAt: null,
  confirmedAt: null,
  note: null,
  updatedAt: "",
};

/** Set by an admin, so none of these live in code. */
export type AutomationSettings = {
  enabled: boolean;
  requirePaid: boolean;
  forceSafeMode: boolean;
  maxDailyLimit: number;
  maxWeeklyLimit: number;
  /** Most emails per person in any 30 days. */
  maxMonthlyLimit: number;
  /** Time to look over an email and cancel it before it can go. */
  delayMinutes: number;
  /** Listings published longer ago than this are left alone. */
  maxAgeDays: number;
  /** Extra direction for the AI that writes the email. */
  emailInstructions: string;
};

export const DEFAULT_SETTINGS: AutomationSettings = {
  enabled: true,
  requirePaid: true,
  forceSafeMode: false,
  // Emails only. Gmail itself allows more, but new bursts get marked as spam.
  maxDailyLimit: 20,
  maxWeeklyLimit: 140,
  maxMonthlyLimit: 600,
  delayMinutes: 30,
  maxAgeDays: 14,
  emailInstructions: "",
};

export type QueueStatus = "confirm" | "scheduled" | "sending" | "sent" | "failed" | "cancelled" | "check";

export const QUEUE_LABEL: Record<QueueStatus, string> = {
  confirm: "Needs your yes",
  scheduled: "Scheduled",
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  cancelled: "Cancelled",
  check: "Check your Sent folder",
};

export type QueueItem = {
  id: string;
  userId: string;
  jobId: string | null;
  postId: string | null;
  applicationId: string;
  /** Set when it waits for a yes because the listing asks for something only the person knows. */
  askFor?: "details";
  title: string;
  company: string;
  /** Test emails of this one sent or queued today. */
  testRuns?: number;
  /** Cancelled by circumstance, so it may be prepared again later. */
  requeue?: boolean;
  /** The person cancelled it, so this role is not queued again from anywhere. */
  byPerson?: boolean;
  /** The person confirmed they may work where the listing requires. */
  mayWork?: boolean;
  /** Why the job suited them, as it was when the email was prepared. */
  why?: string[];
  /** The listing's words the address came with. */
  quote?: string | null;
  /** The person said the email came back. */
  bouncedAt?: string | null;
  /** The application address. In safe mode the email goes to the person instead. */
  to: string;
  test: boolean;
  /** Sent or scheduled by the person from the application, not by Auto Apply. */
  manual?: boolean;
  status: QueueStatus;
  scheduledAt: string;
  claimedAt: string | null;
  sentAt: string | null;
  attempts: number;
  messageId: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Why a job in the person's line of work was not applied to. */
export type LeftReason = "experience" | "place" | "permit" | "company" | "preference" | "role" | "applied" | "declined";

export const LEFT_LABEL: Record<LeftReason, string> = {
  experience: "Ask for more experience",
  place: "Not in your places",
  permit: "Need a permit or citizenship you don't have",
  company: "Companies you left out",
  preference: "Don't fit your other preferences",
  role: "A different role from the ones you want",
  applied: "You already applied",
  declined: "You said no",
};

export type LeftOut = {
  jobId: string | null;
  postId: string | null;
  title: string;
  company: string;
  reason: LeftReason;
  /** Cities that would have made it fit, when only the place ruled it out. */
  wouldFit?: string[];
  /** Job names close to theirs that would let it in. */
  wouldRole?: string[];
};

export type ActivityEntry = { id: string; userId: string; at: string; action: string; detail: string };
/** Minutes between one person's emails, less when their hours are too short to fit them all. */
export function sendGap({ startTime, endTime }: { startTime: string; endTime: string }, perDay: number): number {
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
  return Math.max(5, Math.min(20, Math.floor((minutes(endTime) - minutes(startTime)) / Math.max(1, perDay) / 5) * 5));
}

/** "HH:mm" as people say it, such as "9 am". */
export const clock = (value: string) => {
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};
