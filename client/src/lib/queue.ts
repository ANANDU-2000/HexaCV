/** Auto Apply emails, split by whether the person has something to do. */
import type { QueueItem, QueueStatus } from "@shared/automation";

const NEEDS_YOU: QueueStatus[] = ["confirm", "failed", "check"];
const WAITING: QueueStatus[] = ["scheduled", "sending"];

export function queueGroups<T extends QueueItem>(items: T[]) {
  return {
    needsYou: items.filter(i => NEEDS_YOU.includes(i.status)),
    waiting: items.filter(i => WAITING.includes(i.status)),
    history: items.filter(i => !NEEDS_YOU.includes(i.status) && !WAITING.includes(i.status)),
  };
}
