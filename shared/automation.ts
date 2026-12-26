/** Auto Apply: the person's rules, the admin's limits and the send queue. */

export type AutomationStatus = "off" | "active" | "paused";

export type SendRules = {
  resumeId: string;
  dailyLimit: number;
  weeklyLimit: number;
  /** "HH:mm" in the person's time zone. */
  startTime: string;
  endTime: string;
  timezone: string;
  /** While on, every email goes to the person's own inbox. */
  safeMode: boolean;
};

export type AutomationRule = SendRules & {
  status: AutomationStatus;
  /** When the person authorised automatic sending. */
  consentAt: string | null;
  /** Why nothing is happening, when that is so. */
  note: string | null;
  updatedAt: string;
};

export const DEFAULT_RULE: AutomationRule = {
  resumeId: "",
  dailyLimit: 3,
  weeklyLimit: 10,
  startTime: "09:00",
  endTime: "18:00",
  timezone: "Asia/Kolkata",
  safeMode: true,
  status: "off",
  consentAt: null,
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
  maxDailyLimit: 10,
  maxWeeklyLimit: 70,
  maxMonthlyLimit: 200,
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

export type ActivityEntry = { id: string; userId: string; at: string; action: string; detail: string };
