/**
 * A yes or a skip a person gave a job before anything was written for it. Kept
 * by role, so the same job from another source keeps the same answer.
 */
import { hashOf } from "../jobs/normalize";
import { getStore } from "../store";
import { roleKey } from "./queue";

const PICKS = "jobPicks";

type JobPick = { id: string; userId: string; role: string; yes: boolean; at: string };

const pickId = (userId: string, role: string) => `${userId}_${hashOf(role)}`;

/** `null` takes the answer back. */
export async function savePick(userId: string, job: { company: string; title: string }, yes: boolean | null): Promise<void> {
  const role = roleKey(job);
  const id = pickId(userId, role);
  if (yes === null) await getStore().delete(PICKS, id);
  else await getStore().set(PICKS, id, { id, userId, role, yes, at: new Date().toISOString() } satisfies JobPick);
}

/** Every answer this person gave, by role. */
export async function picksOf(userId: string): Promise<Map<string, boolean>> {
  const rows = await getStore().list<JobPick>(PICKS, { where: [["userId", "==", userId]] });
  return new Map(rows.map(row => [row.role, row.yes]));
}
