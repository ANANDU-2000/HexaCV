import { ListFilter, Search, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { RANGES } from "@/lib/adminRange";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { useRange } from "./address";

const control =
  "h-9 min-w-0 rounded-[10px] border border-input bg-card px-2.5 text-[13px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:text-base";

export type Option = { value: string; label: string };

export function Choice({
  label,
  value,
  options,
  any,
  onChange,
  disabled,
  showLabel,
  className,
}: {
  label: string;
  value: string;
  options: readonly Option[];
  /** What the empty choice says, such as "Any plan". */
  any?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  showLabel?: boolean;
  className?: string;
}) {
  const select = (
    <select
      aria-label={showLabel ? undefined : label}
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
      className={cn(control, showLabel && "mt-1.5 w-full", className)}
    >
      {any && <option value="">{any}</option>}
      {options.map(option => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  );
  return showLabel ? <label className="block text-[13px] font-medium text-foreground">{label}{select}</label> : select;
}

/** Searches shortly after typing stops, so there is no button to press. */
export function SearchBox({ label, value, onSearch, className }: { label: string; value: string; onSearch: (text: string) => void; className?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = window.setTimeout(() => onSearch(text.trim()), 350);
    return () => window.clearTimeout(timer);
  });
  return (
    <div role="search" className={cn("relative min-w-0 flex-1 basis-52 sm:max-w-80", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="text"
        inputMode="search"
        aria-label={label}
        placeholder={label}
        maxLength={100}
        value={text}
        onChange={e => setText(e.target.value)}
        className="h-9 bg-card pl-9 pr-9 text-[13px] pointer-coarse:h-11 pointer-coarse:text-base"
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => { setText(""); onSearch(""); }}
          className="absolute right-1 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

export type Applied = { label: string; clear: () => void };

/** Search beside the filters. On a phone the filters move into a drawer, and what is applied stays in view. */
export function FilterBar({ search, filters, applied, onClear }: { search?: ReactNode; filters?: ReactNode; applied: Applied[]; onClear: () => void }) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {search}
        {filters && (
          <>
            <div className="hidden flex-wrap items-center gap-2 md:flex">{filters}</div>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" size="sm" className="md:hidden">
                  <ListFilter aria-hidden /> Filters{applied.length ? ` (${applied.length})` : ""}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[85svh] gap-0 rounded-t-[16px]">
                <SheetHeader className="pr-14">
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>The list changes as you choose.</SheetDescription>
                </SheetHeader>
                <div className="grid min-h-0 gap-3 overflow-y-auto px-4 pb-4 pt-1 [&_[role=search]]:max-w-none [&_input]:w-full [&_label]:grid [&_select]:w-full [&_select]:max-w-none">{filters}</div>
                <SheetFooter className="flex-row border-t border-border-subtle pb-[max(1rem,env(safe-area-inset-bottom))] [&>button]:flex-1">
                  <Button variant="outline" disabled={!applied.length} onClick={onClear}>Clear all</Button>
                  <SheetClose asChild><Button>Show the list</Button></SheetClose>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>
      {applied.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {applied.map(item => (
            <button
              key={item.label}
              type="button"
              onClick={item.clear}
              aria-label={`Remove filter: ${item.label}`}
              className="inline-flex min-h-7 items-center gap-1 rounded-md bg-primary-soft px-2 text-xs font-medium text-primary-dark outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:px-3"
            >
              {item.label} <X className="size-3" aria-hidden />
            </button>
          ))}
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs pointer-coarse:h-11" onClick={onClear}>Clear all</Button>
        </div>
      )}
    </div>
  );
}

export function DateBox({ label, value, min, max, onChange }: { label: string; value: string; min?: string; max?: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
      {label}
      <input type="date" className={control} value={value} min={min || undefined} max={max || undefined} onChange={e => onChange(e.target.value)} />
    </label>
  );
}

/** One choice from a few, such as a period or a state. */
export function Segments<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { value: T; label: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full flex-wrap gap-0.5 max-sm:w-full rounded-[10px] border border-border-subtle bg-muted p-0.5">
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[13px] max-sm:flex-auto max-sm:px-2 max-[359px]:px-1 max-[359px]:text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:min-w-11",
            value === option.value ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** The dates a page shows. Kept in the address. */
export function RangePicker() {
  const { range, setRange } = useRange();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segments
        label="Dates"
        value={range.id}
        options={RANGES.map(r => ({ value: r.id, label: r.label }))}
        onChange={id => setRange(id === "custom" ? { range: id, start: range.start, end: range.end } : { range: id, start: undefined, end: undefined })}
      />
      {range.id === "custom" && (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          <DateBox label="From" value={range.start} max={range.end} onChange={start => start && setRange({ start })} />
          <DateBox label="to" value={range.end} min={range.start} onChange={end => end && setRange({ end })} />
        </div>
      )}
      {"problem" in range && <p role="alert" className="w-full text-[13px] text-destructive">{range.problem}</p>}
    </div>
  );
}
