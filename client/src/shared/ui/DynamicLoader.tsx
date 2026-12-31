import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { BrandMark } from "./Brand";

/** The mark with its line climbing, for a wait that fills a page or a panel. */
export function LoadingMark({ className }: { className?: string }) {
  return (
    <span className={cn("hx-mark-loading inline-flex", className)} aria-hidden>
      <BrandMark className="size-10" />
    </span>
  );
}

/** A ring for small places, such as inside a button. */
export function SpinnerRing({ className, size = 16 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("hx-spin shrink-0", className)}
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
      <path d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Dynamic status loader with optional rotating contextual phase labels.
 * Use instead of bare "Loading…" so people always know what is happening.
 */
export function DynamicLoader({
  labels,
  sublabel,
  intervalMs = 1800,
  compact = false,
  className,
}: {
  labels: string[];
  sublabel?: string;
  intervalMs?: number;
  compact?: boolean;
  className?: string;
}) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
    if (labels.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex(prev => (prev + 1) % labels.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [labels.join("|"), intervalMs]);

  const active = labels[index] ?? "Working…";

  if (compact) {
    return (
      <span role="status" aria-live="polite" className={cn("inline-flex items-center gap-2 text-sm text-muted-foreground", className)}>
        <SpinnerRing size={14} className="text-primary" />
        <span key={active} className="hx-panel-in">{active}</span>
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center gap-3 py-10 text-center", className)}
    >
      <LoadingMark />
      <div className="space-y-1">
        <p key={active} className="hx-panel-in text-sm font-medium tracking-[-0.01em] text-foreground">
          {active}
        </p>
        {sublabel && <p className="text-xs text-muted-foreground">{sublabel}</p>}
      </div>
    </div>
  );
}

/** Soft Apple shimmer skeleton rows for tables and cards. */
export function SkeletonRows({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading content" className={cn("space-y-3 py-2", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle px-4 py-3.5">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="hx-shimmer h-3.5 w-2/5 rounded-full" />
            <div className="hx-shimmer h-2.5 w-3/5 rounded-full" />
          </div>
          <div className="hx-shimmer h-7 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Shimmer KPI tile grid matching Admin Overview & dashboard cards. */
export function SkeletonStats({ count = 4 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-[20px] border border-border-subtle bg-card p-5 space-y-3">
          <div className="hx-shimmer h-3 w-20 rounded-full" />
          <div className="hx-shimmer h-7 w-24 rounded-lg" />
          <div className="hx-shimmer h-2.5 w-3/4 rounded-full" />
        </div>
      ))}
    </div>
  );
}
