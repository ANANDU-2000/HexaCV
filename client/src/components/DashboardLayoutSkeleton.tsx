import { Skeleton } from "@/shared/ui/skeleton";

/** The shell while the account loads: same column widths, so nothing moves when it arrives. */
export function DashboardLayoutSkeleton() {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden w-60 shrink-0 space-y-2 border-r border-sidebar-border bg-sidebar p-4 md:block" aria-hidden>
        <Skeleton className="mb-5 h-7 w-24" />
        {[0, 1, 2, 3, 4].map(i => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
      <main className="flex-1 px-4 pt-5 lg:px-8 lg:pt-8" aria-busy="true">
        <div className="mx-auto w-full max-w-[1120px]">
          <h1 className="sr-only">Loading your account</h1>
          <Skeleton className="h-9 w-44" />
          <Skeleton className="mt-3 h-4 w-72 max-w-full" />
          <Skeleton className="mt-8 h-24 w-full" />
          <Skeleton className="mt-4 h-24 w-full" />
        </div>
      </main>
    </div>
  );
}
