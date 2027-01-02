/** Filters live in the address, so a page can be reloaded or shared as it was. */
import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { rangeFrom } from "@/lib/adminRange";

/** Never put a name or an email here: addresses end up in logs and history. */
export function useAddress() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(search);
  return {
    get: (key: string) => params.get(key),
    /** A changed filter goes back to page one unless the page itself is what changed. */
    set: (patch: Record<string, string | null | undefined>) => {
      const next = new URLSearchParams(window.location.search);
      if (!("page" in patch) && !("user" in patch) && !("open" in patch)) next.delete("page");
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      navigate(`/admin?${next}`, { replace: true });
    },
    page: Math.max(1, Number(params.get("page")) || 1),
  };
}

export function useRange() {
  const { get, set } = useAddress();
  const id = get("range");
  const start = get("start");
  const end = get("end");
  const range = useMemo(() => rangeFrom(id, start, end), [id, start, end]);
  return { range, setRange: (patch: { range?: string; start?: string; end?: string }) => set(patch) };
}
