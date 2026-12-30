import { Fragment, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { Input } from "@/shared/ui/input";

export const money = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const when = (value: Date | string | null | undefined) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Not yet";

export const muted = "text-sm text-muted-foreground";

/** One part of an admin page: a hairline, its name, an optional control, then full-width data. */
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
    <section className="border-t border-border py-8">
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 className="type-title">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stats({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
      {children}
    </dl>
  );
}

export function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) {
  return (
    <div className="min-w-0 border-t border-border pt-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="block break-words text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </span>
        {note && (
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {note}
          </span>
        )}
      </dd>
    </div>
  );
}

type TableRow = { id: string; cells: ReactNode[]; detail?: ReactNode };

/** A table from 1024px. On smaller screens each row is a block, with the column name beside each value. */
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
        <tr role="row" className="bg-muted text-left text-muted-foreground">
          {head.map((name, i) => (
            <th
              key={i}
              role="columnheader"
              scope="col"
              className="px-3 py-2.5 font-medium first:rounded-l-lg last:rounded-r-lg"
            >
              {name || <span className="sr-only">Actions</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block lg:table-row-group">
        {rows.map(row => (
          <Fragment key={row.id}>
            <tr
              role="row"
              className="block border-b border-border py-3 lg:table-row lg:py-0"
            >
              {row.cells.map((cell, i) => (
                <td
                  key={i}
                  role="cell"
                  className={`flex gap-3 py-0.5 lg:table-cell lg:px-3 lg:py-3 lg:align-top ${i === 0 ? "font-medium" : ""}`}
                >
                  {i > 0 && head[i] && (
                    <span
                      className="w-28 shrink-0 text-muted-foreground lg:hidden"
                      aria-hidden
                    >
                      {head[i]}
                    </span>
                  )}
                  <span
                    className={`min-w-0 ${typeof cell === "string" && /\S{20,}/.test(cell) ? "[overflow-wrap:anywhere]" : "break-words"}`}
                  >
                    {cell}
                  </span>
                </td>
              ))}
            </tr>
            {row.detail && (
              <tr
                role="row"
                className="block border-b border-border lg:table-row"
              >
                <td
                  role="cell"
                  colSpan={head.length}
                  className="block py-4 lg:table-cell lg:px-3"
                >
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
  if (query.isLoading)
    return (
      <div role="status" aria-label="Loading">
        <Skeleton className="h-40" />
      </div>
    );
  if (query.error)
    return (
      <p className="text-sm text-destructive" role="alert">
        {query.error.message}
      </p>
    );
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
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        onClick={() => setOpen(true)}
      >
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
      <label className="min-w-0 flex-1 basis-56 text-sm font-medium">
        {label}: why?
        <Input
          value={reason}
          onChange={e => setReason(e.target.value)}
          minLength={3}
          maxLength={500}
          required
          autoFocus
          className="mt-1 min-h-11"
        />
      </label>
      <Button
        type="submit"
        variant={destructive ? "destructive" : "default"}
        className="min-h-11"
        disabled={pending || reason.trim().length < 3}
      >
        Confirm
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11"
        onClick={() => setOpen(false)}
      >
        Cancel
      </Button>
    </form>
  );
}
