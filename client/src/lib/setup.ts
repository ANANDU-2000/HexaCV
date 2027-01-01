/** Which parts of setting up Auto Apply are done, from what is actually saved. */
export type StepId = "cv" | "roles" | "gmail" | "limits" | "activate";

type State = {
  rule: { confirmedAt: string | null; resumeId: string; status: string };
  gmail: { status: string };
};

export function setupSteps({ rule, gmail }: State, hasCv: boolean): { id: StepId; title: string; done: boolean }[] {
  return [
    { id: "cv", title: "Your CV", done: hasCv },
    { id: "roles", title: "Roles and places", done: hasCv && !!rule.confirmedAt },
    { id: "gmail", title: "Connect Gmail", done: gmail.status === "connected" },
    // Saving the limits is what records the CV to start from.
    { id: "limits", title: "Limits and hours", done: !!rule.resumeId },
    { id: "activate", title: "Turn it on", done: rule.status !== "off" },
  ];
}

/** The first thing everything else depends on that isn't filled in yet. */
export function missingBasic(hasCv: boolean, profile: { skills: string[]; targetRoles: string[] }) {
  if (!hasCv) {
    return {
      id: "cv" as const,
      title: "Add your CV",
      body: "Applications are tailored from it. Upload the one you have, or write one here.",
      href: "/builder/upload",
      action: "Upload a CV",
    };
  }
  if (!profile.skills.length || !profile.targetRoles.length) {
    return {
      id: "profile" as const,
      title: "Complete your career profile",
      body: "Your roles and skills decide which jobs are shown first and what counts as a gap.",
      href: "/profile",
      action: "Open career profile",
    };
  }
  return null;
}

/** Where setup goes on: the questions first, then Gmail, limits and turning it on. */
export const setupHref = (rule: { confirmedAt: string | null }) => (rule.confirmedAt ? "/auto-apply" : "/onboarding");
