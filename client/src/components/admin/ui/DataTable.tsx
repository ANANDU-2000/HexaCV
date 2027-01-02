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
  /** Shown only where there is plenty of room. The drawer has it everywhere. */
  wideOnly?: boolean;
  hideHead?: boolean;
  /** Short words and dates stay on one line. */
  keep?: boolean;
  /** A small menu that sits in the top corner of the row's block on a phone. */
  corner?: boolean;
};

export type Sort = { by: string; dir: "asc" | "desc"; onChange: (by: string, dir: "asc" | "desc") => void };

/**
 * These follow the space the table has, not the screen, so the same table works across a page,
 * in half of one, and beside an open menu. `blocks` becomes rows at 672px; `small` always is rows.
 */
const LOOK = {
  blocks: {
    table: "block @2xl:table",
    head: "hidden @2xl:table-header-group",
    body: "block @2xl:table-row-group",
    row: "relative block px-4 py-3 sm:px-5 @2xl:table-row @2xl:p-0 @2xl:hover:bg-muted/40",
    pad: "@2xl:px-2 @2xl:py-2.5 @2xl:first:pl-5 @2xl:last:pr-5 @4xl:px-3",
    cell: "flex gap-3 py-1 @2xl:table-cell @2xl:align-middle",
    corner: "absolute right-2 top-2 @2xl:static @2xl:table-cell @2xl:align-middle",
    wide: "hidden @2xl:hidden @4xl:table-cell",
    number: "tabular-nums @2xl:text-right @2xl:whitespace-nowrap",
    keep: "@4xl:whitespace-nowrap",
    name: "@2xl:hidden",
  },
  small: {
    table: "table",
    head: "",
    body: "",
    row: "hover:bg-muted/40",
    pad: "px-2 py-2.5 first:pl-4 last:pr-4 @2xl:px-3 @2xl:first:pl-5 @2xl:last:pr-5",
    cell: "align-middle",
    corner: "align-middle",
    wide: "hidden @md:table-cell",
    number: "text-right tabular-nums whitespace-nowrap",
    keep: "whitespace-nowrap",
    name: "hidden",
  },
};

/** Rows where there is room, one block per row where there isn't. Never scrolls sideways. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  id,
  sort,
  busy,
  small,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  id: (row: T) => string;
  sort?: Sort;
  /** Newer rows are on their way. */
  busy?: boolean;
  /** A name and a few short numbers, which fit as rows on any screen. */
  small?: boolean;
}) {
  const look = LOOK[small ? "small" : "blocks"];
  const corner = columns.some(column => column.corner);
  return (
    <div className="@container">
      {sort && (
        <label className="flex items-center gap-2 border-b border-border-subtle px-4 py-2 text-[13px] text-muted-foreground sm:px-5 @2xl:hidden">
          Sort by
          <select
            value={`${sort.by}.${sort.dir}`}
            onChange={event => {
              const [by, dir] = event.target.value.split(".");
              sort.onChange(by!, dir as "asc" | "desc");
            }}
            className="h-9 min-w-0 flex-1 rounded-[10px] border border-input bg-card px-2.5 text-[13px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:text-base"
          >
            {columns.filter(column => column.sort).flatMap(column => [
              <option key={`${column.sort}.desc`} value={`${column.sort}.desc`}>{column.head}, high to low</option>,
              <option key={`${column.sort}.asc`} value={`${column.sort}.asc`}>{column.head}, low to high</option>,
            ])}
          </select>
        </label>
      )}
      <table role="table" aria-busy={busy || undefined} className={cn("w-full text-sm transition-opacity", look.table, busy && "opacity-60")}>
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className={cn("bg-muted/60", look.head)}>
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
                    "border-y border-border-subtle text-left text-xs font-medium text-muted-foreground",
                    look.pad,
                    "py-2 @2xl:py-2",
                    column.number && "text-right",
                    column.wideOnly && look.wide
                  )}
                >
                  {column.sort && sort ? (
                    <button
                      type="button"
                      onClick={() => sort.onChange(column.sort!, sorted === "desc" ? "asc" : "desc")}
                      className="-mx-1.5 inline-flex min-h-7 items-center gap-1 rounded-md px-1.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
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
        <tbody role="rowgroup" className={look.body}>
          {rows.map(row => (
            <tr key={id(row)} role="row" className={cn("border-b border-border-subtle last:border-b-0", look.row)}>
              {columns.map((column, i) => (
                <td
                  key={column.head}
                  role="cell"
                  className={cn(
                    "min-w-0",
                    column.corner ? look.corner : look.cell,
                    look.pad,
                    column.number && look.number,
                    column.keep && look.keep,
                    column.wideOnly && look.wide,
                    !small && !column.number && !column.hideHead && (i === 0 ? "@2xl:min-w-44" : "@2xl:min-w-24"),
                    i === 0 && corner && "pr-12 @2xl:pr-3"
                  )}
                >
                  {i > 0 && !column.hideHead && (
                    <span className={cn("w-28 shrink-0 text-muted-foreground", look.name)} aria-hidden>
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
    </div>
  );
}

/** The first cell of a row that opens a drawer. */
export function RowLink({ onClick, title, sub, lead }: { onClick: () => void; title: ReactNode; sub?: ReactNode; lead?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group -m-1 flex w-[calc(100%+.5rem)] items-center gap-3 rounded-lg p-1 text-left @2xl:w-auto @2xl:max-w-full outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
    >
      {lead}
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-foreground underline-offset-4 group-hover:underline">{title}</span>
        {sub && <span className="block text-[13px] text-muted-foreground">{sub}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground @2xl:hidden" aria-hidden />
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
