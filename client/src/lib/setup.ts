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
