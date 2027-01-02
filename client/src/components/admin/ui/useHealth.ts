import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";

/**
 * The health checks. They ask outside services and can take seconds, and requests made together
 * are answered together, so these go a moment later and never hold up the page's own numbers.
 */
export function useHealth() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 50);
    return () => window.clearTimeout(timer);
  }, []);
  const query = trpc.admin.health.useQuery(undefined, { staleTime: 60_000, enabled: ready });
  // Waiting to ask counts as loading.
  return { ...query, isLoading: query.isPending };
}
