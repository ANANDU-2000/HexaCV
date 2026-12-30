import { useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { DynamicLoader, SkeletonRows } from "@/shared/ui/DynamicLoader";
import { Input } from "@/shared/ui/input";

export const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const when = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export const muted = "text-[13px] text-muted-foreground";

export function Card({
  title,
  description,
  action,
  children,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="apple-card border border-border-subtle bg-card p-5 sm:p-6">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-foreground">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  note,
  tone = "neutral",
}: {
  label: string;
  value: ReactNode;
  note?: string;
  tone?: "neutral" | "success" | "primary" | "warning";
}) {
  const valueTone =
    tone === "success"
      ? "text-[color:var(--verified-green)]"
      : tone === "primary"
        ? "text-primary"
        : tone === "warning"
          ? "text-[color:var(--warning)]"
          : "text-foreground";
  return (
    <div className="apple-card apple-card-hover border border-border-subtle bg-card p-5">
      <p className="text-[12px] font-medium tracking-[-0.01em] text-muted-foreground">{label}</p>
      <p className={`mt-1.5 font-display text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${valueTone}`}>
        {value}
      </p>
      {note && <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Loading, failed and empty states with Apple dynamic loaders & skeletons. */
export function State({
  query,
  empty,
  loadingLabels,
  skeleton,
  children,
}: {
  query: { isLoading: boolean; error: { message: string } | null };
  empty?: string | false;
  loadingLabels?: string[];
  skeleton?: ReactNode;
  children: ReactNode;
}) {
  if (query.isLoading) {
    if (skeleton) return <>{skeleton}</>;
    if (loadingLabels?.length) return <DynamicLoader labels={loadingLabels} />;
    return <SkeletonRows rows={4} />;
  }
  if (query.error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-[13.5px] text-destructive"
      >
        {query.error.message}
      </div>
    );
  }
  if (empty) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-[13.5px] text-muted-foreground">
        {empty}
      </p>
    );
  }
  return <>{children}</>;
}

/** A change to someone's account or money: asks why, and the reason is logged. */
export function ReasonAction({
  label,
  onConfirm,
  pending,
  destructive,
}: {
  label: string;
  onConfirm: (reason: string) => void;
  pending?: boolean;
  destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="apple-pill h-9 px-3.5 text-[13px]"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
    );
  }
  return (
    <form
      className="apple-panel-in flex w-full flex-wrap items-end gap-2 rounded-2xl border border-border-subtle bg-muted/50 p-3"
      onSubmit={e => {
        e.preventDefault();
        onConfirm(reason.trim());
        setOpen(false);
        setReason("");
      }}
    >
      <label className="min-w-0 flex-1 basis-56 text-[12px] font-medium text-muted-foreground">
        {label} — reason (saved to audit log)
        <Input
          value={reason}
          onChange={e => setReason(e.target.value)}
          minLength={3}
          maxLength={500}
          required
          autoFocus
          placeholder="Short reason…"
          className="mt-1 h-9 rounded-xl bg-background"
        />
      </label>
      <Button
        type="submit"
        size="sm"
        variant={destructive ? "destructive" : "default"}
        className="apple-pill h-9 px-4"
        disabled={pending || reason.trim().length < 3}
      >
        Confirm
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="apple-pill h-9 px-3"
        onClick={() => setOpen(false)}
      >
        Cancel
      </Button>
    </form>
  );
}
