import { Skeleton } from "@/shared/ui/skeleton";

/** The shell while the account loads: the same top bar, so nothing moves when it arrives. */
export function DashboardLayoutSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="hidden h-14 shrink-0 border-b border-border px-6 md:block" aria-hidden>
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between">
          <Skeleton className="h-7 w-24" />
          <Skeleton className="size-9 rounded-full" />
        </div>
      </div>
      <main className="flex-1 px-4 pt-5 lg:px-8 lg:pt-8" aria-busy="true">
        <div className="mx-auto w-full max-w-[1280px]">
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
