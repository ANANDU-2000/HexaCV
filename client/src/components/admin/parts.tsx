import { useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";

export const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const when = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export const muted = "text-sm text-muted-foreground";

export function Card({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-base font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Loading, failed and empty, in one place. */
export function State({
  query,
  empty,
  children,
}: {
  query: { isLoading: boolean; error: { message: string } | null };
  empty?: string | false;
  children: ReactNode;
}) {
  if (query.isLoading) return <p className={muted} role="status">Loading…</p>;
  if (query.error) return <p className="text-sm text-destructive" role="alert">{query.error.message}</p>;
  if (empty) return <p className={muted}>{empty}</p>;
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
      <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2"
      onSubmit={e => {
        e.preventDefault();
        onConfirm(reason.trim());
        setOpen(false);
        setReason("");
      }}
    >
      <label className="min-w-0 flex-1 basis-56 text-xs font-semibold">
        {label}: why?
        <Input value={reason} onChange={e => setReason(e.target.value)} minLength={3} maxLength={500} required autoFocus className="mt-1 min-h-11" />
      </label>
      <Button type="submit" variant={destructive ? "destructive" : "default"} className="min-h-11" disabled={pending || reason.trim().length < 3}>
        Confirm
      </Button>
      <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </form>
  );
}
