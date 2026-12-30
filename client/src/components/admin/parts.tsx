import { Fragment, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { DynamicLoader, SkeletonRows } from "@/shared/ui/DynamicLoader";
import { Input } from "@/shared/ui/input";

export const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const when = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—";

export const muted = "text-[13px] text-muted-foreground";

/** One part of an admin page in the Apple card rhythm. */
export function Block({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="hx-card border border-border-subtle bg-card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-[17px] font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stats({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</dl>;
}

type TableRow = { id: string; cells: ReactNode[]; detail?: ReactNode };

/** Responsive Apple-clean table (hairline ruled on desktop, stacked blocks on phone). */
export function Table({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: TableRow[];
}) {
  return (
    <table role="table" className="block w-full text-sm lg:table">
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="hidden lg:table-header-group">
        <tr role="row" className="border-b border-border-subtle text-left text-xs font-medium text-muted-foreground">
          {head.map((name, i) => (
            <th key={i} role="columnheader" scope="col" className="px-3 py-2.5 font-medium">
              {name || <span className="sr-only">Actions</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block lg:table-row-group">
        {rows.map(row => (
          <Fragment key={row.id}>
            <tr role="row" className="block border-b border-border-subtle py-3 transition-colors hover:bg-muted/40 lg:table-row lg:py-0">
              {row.cells.map((cell, i) => (
                <td
                  key={i}
                  role="cell"
                  className={`flex gap-3 py-0.5 lg:table-cell lg:px-3 lg:py-3 lg:align-top ${i === 0 ? "font-medium" : ""}`}
                >
                  {i > 0 && head[i] && (
                    <span className="w-28 shrink-0 text-muted-foreground lg:hidden" aria-hidden>
                      {head[i]}
                    </span>
                  )}
                  <span className={`min-w-0 ${typeof cell === "string" && /\S{20,}/.test(cell) ? "[overflow-wrap:anywhere]" : "break-words"}`}>
                    {cell}
                  </span>
                </td>
              ))}
            </tr>
            {row.detail && (
              <tr role="row" className="block border-b border-border-subtle bg-muted/25 lg:table-row">
                <td role="cell" colSpan={head.length} className="block py-4 lg:table-cell lg:px-3">
                  {row.detail}
                </td>
              </tr>
            )}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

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
    <section className="hx-card border border-border-subtle bg-card p-5 sm:p-6">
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
    <div className="hx-card hx-card-hover border border-border-subtle bg-card p-5">
      <p className="text-xs font-medium tracking-[-0.01em] text-muted-foreground">{label}</p>
      <p className={`mt-1.5 font-display text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${valueTone}`}>
        {value}
      </p>
      {note && <p className="mt-2 text-xs leading-snug text-muted-foreground">{note}</p>}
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
        className="rounded-2xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"
      >
        {query.error.message}
      </div>
    );
  }
  if (empty) {
    return (
      <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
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
        className="rounded-lg h-9 pointer-coarse:h-11 px-3.5 text-[13px]"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
    );
  }
  return (
    <form
      className="hx-panel-in flex w-full flex-wrap items-end gap-2 rounded-2xl border border-border-subtle bg-muted/50 p-3"
      onSubmit={e => {
        e.preventDefault();
        onConfirm(reason.trim());
        setOpen(false);
        setReason("");
      }}
    >
      <label className="min-w-0 flex-1 basis-56 text-xs font-medium text-muted-foreground">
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
        className="rounded-lg h-9 pointer-coarse:h-11 px-4"
        disabled={pending || reason.trim().length < 3}
      >
        Confirm
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="rounded-lg h-9 pointer-coarse:h-11 px-3"
        onClick={() => setOpen(false)}
      >
        Cancel
      </Button>
    </form>
  );
}
