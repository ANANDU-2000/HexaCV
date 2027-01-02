import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { count } from "./format";

export type Column<T> = {
  head: string;
  cell: (row: T) => ReactNode;
  /** The name the server sorts by. */
  sort?: string;
  number?: boolean;
  /** Left out of the phone view, where the drawer has it. */
  wideOnly?: boolean;
  hideHead?: boolean;
  /** Short words and dates stay on one line. */
  keep?: boolean;
};

export type Sort = { by: string; dir: "asc" | "desc"; onChange: (by: string, dir: "asc" | "desc") => void };

/** Rows on a wide screen, one block per row on a phone. Never scrolls sideways. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  id,
  sort,
  busy,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  id: (row: T) => string;
  sort?: Sort;
  /** Newer rows are on their way. */
  busy?: boolean;
}) {
  return (
    <table role="table" aria-busy={busy || undefined} className={cn("block w-full text-sm transition-opacity lg:table", busy && "opacity-60")}>
      <caption className="sr-only">{caption}</caption>
      <thead role="rowgroup" className="hidden bg-muted/60 lg:table-header-group">
        <tr role="row">
          {columns.map(column => {
            const sorted = sort && column.sort === sort.by ? sort.dir : null;
            const Arrow = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
            return (
              <th
                key={column.head}
                role="columnheader"
                scope="col"
                aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
                className={cn(
                  "border-y border-border-subtle px-3 py-2 text-left text-xs font-medium text-muted-foreground first:pl-5 last:pr-5",
                  column.number && "text-right"
                )}
              >
                {column.sort && sort ? (
                  <button
                    type="button"
                    onClick={() => sort.onChange(column.sort!, sorted === "desc" ? "asc" : "desc")}
                    className="-mx-1.5 inline-flex min-h-7 items-center gap-1 rounded-md px-1.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {column.head}
                    <Arrow className={cn("size-3", sorted ? "text-foreground" : "opacity-60")} aria-hidden />
                  </button>
                ) : column.hideHead ? (
                  <span className="sr-only">{column.head}</span>
                ) : (
                  column.head
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block lg:table-row-group">
        {rows.map(row => (
          <tr
            key={id(row)}
            role="row"
            className="block border-b border-border-subtle px-4 py-3 last:border-b-0 sm:px-5 lg:table-row lg:p-0 lg:hover:bg-muted/40"
          >
            {columns.map((column, i) => (
              <td
                key={column.head}
                role="cell"
                className={cn(
                  "flex min-w-0 gap-3 py-1 lg:table-cell lg:px-3 lg:py-2.5 lg:align-middle lg:first:pl-5 lg:last:pr-5",
                  column.wideOnly && "hidden",
                  column.number && "tabular-nums lg:text-right",
                  (column.keep || column.number) && "lg:whitespace-nowrap"
                )}
              >
                {i > 0 && !column.hideHead && (
                  <span className="w-28 shrink-0 text-muted-foreground lg:hidden" aria-hidden>
                    {column.head}
                  </span>
                )}
                <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{column.cell(row)}</div>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The first cell of a row that opens a drawer. */
export function RowLink({ onClick, title, sub, lead }: { onClick: () => void; title: ReactNode; sub?: ReactNode; lead?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group -m-1 flex max-w-full items-center gap-3 rounded-lg p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
    >
      {lead}
      <span className="min-w-0">
        <span className="block font-medium text-foreground underline-offset-4 group-hover:underline">{title}</span>
        {sub && <span className="block text-[13px] text-muted-foreground">{sub}</span>}
      </span>
    </button>
  );
}

export function Pager({ page, pages, total, noun, onPage }: { page: number; pages: number; total: number; noun: string; onPage: (page: number) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-[13px] text-muted-foreground sm:px-5">
      <span className="tabular-nums" aria-live="polite">
        {count(total)} {noun}
        {pages > 1 && ` · page ${count(page)} of ${count(pages)}`}
      </span>
      {pages > 1 && (
        <span className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            <ChevronLeft aria-hidden /> Previous
          </Button>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next <ChevronRight aria-hidden />
          </Button>
        </span>
      )}
    </div>
  );
}
