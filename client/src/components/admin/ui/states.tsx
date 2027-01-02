import { Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { SkeletonRows, SkeletonStats } from "@/shared/ui/DynamicLoader";

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <Inbox className="size-5 text-muted-foreground" aria-hidden />
      <p className="mt-2 text-sm font-semibold text-foreground">{title}</p>
      {children && <p className="mt-1 max-w-[44ch] text-[13px] text-muted-foreground">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Failed({ message, onRetry, busy }: { message: string; onRetry?: () => void; busy?: boolean }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-destructive-soft px-4 py-3 text-sm text-destructive">
      <span className="min-w-0 break-words">Couldn't load this. {message}</span>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={busy} className="text-foreground">
          <RefreshCw aria-hidden /> Try again
        </Button>
      )}
    </div>
  );
}

type Query = { isLoading: boolean; isFetching?: boolean; error: { message: string } | null; refetch?: () => unknown };

/** What to show while a query loads, if it fails, and once it has answered. */
export function Loaded({
  query,
  loading = "rows",
  children,
}: {
  query: Query;
  loading?: "rows" | "metrics" | ReactNode;
  children: ReactNode;
}) {
  if (query.isLoading) {
    return <>{loading === "rows" ? <SkeletonRows rows={5} className="px-4 py-4 sm:px-5" /> : loading === "metrics" ? <SkeletonStats count={8} /> : loading}</>;
  }
  if (query.error) {
    return <Failed message={query.error.message} busy={query.isFetching} onRetry={query.refetch && (() => void query.refetch!())} />;
  }
  return <>{children}</>;
}
