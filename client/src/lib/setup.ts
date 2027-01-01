/** What setting up still needs, from what is actually saved. */
import { missingDetails, type Details } from "@shared/details";

type Rule = { confirmedAt: string | null; status: string };

export type Left = string;

/** Asked after the basics, each with the details it fills. */
export const FORM_ASKS = {
  visa: ["workIndia", "needsVisa"],
  fine: ["office", "relocate", "shifts"],
  english: ["english"],
  past: ["pastCompanies"],
  address: ["address", "state", "pin"],
  permission: ["privacyOk", "surveyOk"],
} as const;
export type FormAsk = keyof typeof FORM_ASKS;
export const isFormAsk = (id: string): id is FormAsk => id in FORM_ASKS;

export type Known = { label: string; value: string; state: "done" | "now" | "later" };

/** Everything Hexa knows so far, shown beside the questions. */
export function knownRows({ cv, work, study, skills, roles, cities, step, left }: {
  cv: boolean;
  work?: string;
  study?: string;
  skills?: number;
  roles?: string[];
  cities?: string[];
  step: string;
  /** What has no answer yet; null before the first answers are saved. */
  left: string[] | null;
}): Known[] {
  const row = (label: string, value: string, steps: string[], done: boolean): Known => ({ label, value, state: steps.includes(step) ? "now" : done ? "done" : "later" });
  const asked = (ids: string[]) => left !== null && !ids.some(id => left.includes(id));
  const forms = Object.keys(FORM_ASKS);
  const basics = ["phone", "city", "country", "experience", "expectedCtc", "noticePeriod"];
  return [
    row("CV", cv ? "Read" : "", ["cv", "no-cv"], cv),
    ...(work ? [row("Work", work, [], true)] : []),
    ...(study ? [row("Studies", study, [], true)] : []),
    row("Skills", skills ? `${skills} found` : "", ["found", "years"], !!skills),
    row("Jobs", roles?.join(", ") ?? "", ["roles"], !!roles?.length),
    row("Places", cities ? cities.join(", ") || "Anywhere in India" : "", ["cities"], !!cities),
    row("Your details", "", basics, asked(basics)),
    row("Form answers", "", forms, asked(forms)),
    row("Gmail", "", ["gmail", "pass"], asked(["gmail", "pass"])),
    row("Send times", "", ["times", "start"], asked(["gmail", "pass", "times", "start"])),
  ];
}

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
  const asks = [
    ...missingDetails(details).map(f => f.id),
    ...Object.entries(FORM_ASKS).filter(([, fields]) => fields.some(f => !details[f]?.trim())).map(([id]) => id),
  ];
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
