/** Every form Hexa filled or is filling. Asked for again only while one is running. */
import { trpc, type RouterOutputs } from "@/lib/trpc";
import { useEffect, useRef } from "react";

export type FormRow = RouterOutputs["cloudApply"]["forms"][number];

export function useForms(enabled = true): FormRow[] {
  const utils = trpc.useUtils();
  const forms = trpc.cloudApply.forms.useQuery(undefined, { enabled, retry: 1, refetchInterval: q => (q.state.data?.some(f => f.live) ? 2000 : false) }).data;
  const running = !!forms?.some(f => f.live);
  const was = useRef(false);
  useEffect(() => {
    // One just ended: it may have been sent, so the list and its counts are old.
    if (was.current && !running) void utils.applications.invalidate();
    was.current = running;
  }, [running, utils]);
  return forms ?? [];
}
