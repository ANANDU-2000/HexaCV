/** A match in words. There is no score: the evidence is always shown beside the label. */
import type { JobMatch } from "@shared/jobs";

export type Fit = "good" | "gaps" | "unknown";

export const FIT_LABEL: Record<Fit, string> = {
  good: "Good fit",
  gaps: "Some gaps",
  unknown: "More information needed",
};

/** What someone needs to know before "good" can be said. */
const MAIN = ["Location", "Work mode", "Experience"] as const;

export function fitOf(match: JobMatch): Fit {
  if (match.checks.some(c => c.status === "differs") || match.missing.length > match.matched.length) return "gaps";
  const met = (label: string) => match.checks.some(c => c.label === label && c.status === "meets");
  return MAIN.every(met) && match.matched.length > 0 ? "good" : "unknown";
}
