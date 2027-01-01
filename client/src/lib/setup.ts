/** What setting up still needs, from what is actually saved. */
import { missingDetails, type Details } from "@shared/details";

type Rule = { confirmedAt: string | null; status: string };

export type Left = string;

/**
 * The questions left after the first ones, in order: details the CV didn't have,
 * then Gmail, times and one clear yes. Without a pass nothing can be sent, so
 * Gmail isn't asked for.
 */
export function stepsLeft({ details, rule, allowed, gmail }: {
  details: Details;
  rule: Pick<Rule, "status">;
  allowed: boolean;
  gmail: { status: string; available: boolean };
}, skipped: string[] = []): Left[] {
  const asks = missingDetails(details).map(f => f.id);
  const sending =
    rule.status !== "off"
      ? []
      : !allowed
        ? ["pass"]
        : gmail.status === "connected"
          ? ["times", "start"]
          : gmail.available
            ? skipped.includes("gmail") ? [] : ["gmail", "times", "start"]
            : [];
  return [...asks.filter(id => !skipped.includes(id)), ...sending];
}

/** Where setup goes on, or its settings once it is done. */
export const setupHref = (rule: Rule) => (rule.status !== "off" ? "/auto-apply" : rule.confirmedAt ? "/onboarding?step=more" : "/onboarding");
