/** What each AI stage is called on screen. */
const FEATURE: Record<string, string> = {
  career_chat: "Career assistant",
  career_roadmap: "Learning roadmaps",
  interview_questions: "Interview questions",
  interview_evaluate: "Interview feedback",
  application_tailor: "Application drafts",
  cover_letter_generator: "Cover letters",
  job_match_explain: "Job match explanations",
  extract: "Resume parsing",
  application_email: "Application emails",
  target: "Checking CVs and emails",
};

export const featureName = (stage: string) => FEATURE[stage] ?? stage.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

/** What each audit code means. Anything newer shows its code. */
const ACTION: Record<string, string> = {
  "user.suspend": "Account suspended",
  "user.reactivate": "Account reactivated",
  "user.role.admin": "Made an admin",
  "user.role.user": "Admin access ended",
  "user.role.request": "Role change started",
  "user.view": "Account opened",
  "pass.grant": "Pass given",
  "pass.end": "Pass ended",
  "payment.refund.request": "Refund started",
  "payment.refund": "Payment refunded",
  "config.key.test": "Key tested",
  "config.secret.update": "Secret changed",
  "config.setting.update": "Setting changed",
  "config.override.clear": "Setting reset",
  "ai.pause": "AI paused",
  "ai.resume": "AI resumed",
  "ai.route": "AI model changed",
  "job.remove": "Job removed",
  "job.restore": "Job put back",
  "source.add": "Job source added",
  "source.remove": "Job source removed",
  "source.on": "Job source turned on",
  "source.off": "Job source turned off",
  "source.schedule": "Job schedule changed",
  "ticket.open": "Support request reopened",
  "ticket.in_progress": "Support request in progress",
  "ticket.resolved": "Support request resolved",
  "account.delete": "Account deleted",
};

export const actionName = (code: string) => ACTION[code] ?? code;

/** Fixed order, checked for colour-blind readers in both themes. */
export const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"] as const;
