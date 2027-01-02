/**
 * Every application in one list. A tap brings one up close: from the side on a
 * computer, from the bottom on a phone.
 */
import AppRow from "@/components/home/AppRow";
import SendRow, { HandRow, RowList, type Hand, type Item } from "@/components/automation/SendRow";
import type { Moment } from "@/components/home/Stage";
import type { FormRow } from "@/components/home/useForms";
import { Hexa } from "@/components/landing/Characters";
import { passes, siftChoices, WAY_LABEL, type Facts, type Sift } from "@/lib/desk";
import type { Entry, Show } from "@/lib/homeLog";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/shared/ui/sheet";
import { Skeleton } from "@/shared/ui/skeleton";
import { companyDomain } from "@shared/brand";
import { Plus, SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { Link } from "wouter";

/** Draws the CV, so it comes only when a row is looked at. */
const Preview = lazy(() => import("@/components/home/Preview"));

export type Line = { id: string; group: Entry<Item>["group"]; domain: string | null } & Facts &
  (| (Entry<Item> & { hand?: undefined }) | { hand: Hand; item?: undefined; app?: undefined; about?: undefined; kind?: undefined }) & { form?: FormRow };

const TABS: { id: Show; label: string; empty: string }[] = [
  { id: "all", label: "All", empty: "Nothing yet. Each application gets a line here." },
  { id: "next", label: "In line", empty: "Nothing is waiting to go." },
  { id: "you", label: "Needs you", empty: "Nothing needs you." },
  { id: "sent", label: "Sent", empty: "Nothing has gone yet." },
];
/** Below this, looking is quicker than typing. */
const SEARCH_FROM = 9;

const lineOf = (e: Entry<Item>): Line =>
  e.item
    ? { ...e, title: e.item.title, company: e.item.company, location: e.item.location, way: "email", domain: e.item.domain }
    : { ...e, title: e.app.title, company: e.app.company, location: e.app.location ?? null, way: e.app.delivery || e.app.subject ? "email" : "form", domain: companyDomain({ company: e.app.company, email: e.app.delivery?.to }) };

export default function Log({ entries, rule, now, show, onShow, moment, byHand = [], forms = [], foot, look }: {
  entries: Entry<Item>[];
  rule: RouterOutputs["automation"]["overview"]["rule"];
  now: Date;
  show: Show;
  onShow: (show: Show) => void;
  moment?: Moment | null;
  /** Matched jobs that take applications only on their own site. */
  byHand?: Hand[];
  /** Forms Hexa filled or is filling. */
  forms?: FormRow[];
  foot?: ReactNode;
  /** One to bring up close, asked for from outside the list. */
  look?: { id: string } | null;
}) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const [words, setWords] = useState("");
  const [sift, setSift] = useState<Sift>({});
  const [filters, setFilters] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!look) return;
    setPicked(look.id);
    setOpen(true);
  }, [look]);

  const typed = words.trim().toLowerCase();
  const hands = byHand.map((hand): Line => ({ id: hand.jobId ?? hand.postId ?? hand.title, group: "you", hand, title: hand.title, company: hand.company, location: hand.location, way: "form", domain: hand.domain }));
  const formOf = new Map(forms.map(f => [f.applicationId, f]));
  const mine = entries.map(e => ({ ...lineOf(e), form: e.app && formOf.get(e.app.id) }) as Line);
  const of = (group: Show) => (group === "all" ? [...mine, ...hands.slice(0, 3)] : [...mine, ...hands].filter(l => l.group === group));
  const choices = siftChoices(of("all"));
  const sifted = Object.values(sift).filter(Boolean).length;
  const lines = of(show)
    .filter(l => passes(l, sift) && (!typed || `${l.title} ${l.company}`.toLowerCase().includes(typed)))
    // What just moved stays on top until the moment has been seen.
    .sort((a, b) => Number(b.id === moment?.item.id) - Number(a.id === moment?.item.id));

  // Kept open when a filter or a new state takes its row out of the list.
  const current = [...mine, ...hands].find(l => l.id === picked);
  const row = (l: Line) => {
    const props = {
      picked: open && l.id === picked,
      onPick: () => {
        setPicked(l.id);
        setOpen(true);
      },
    };
    if (l.hand) return <HandRow key={l.id} id={l.id} job={l.hand} {...props} />;
    if (l.item) return <SendRow key={l.id} id={l.id} item={l.item} rule={rule} now={now} moment={moment?.item.id === l.id ? (moment.ok ? "sent" : "failed") : undefined} {...props} />;
    return <AppRow key={l.id} id={l.id} app={l.app} kind={l.kind} form={l.form} zone={rule.timezone} now={now} {...props} />;
  };

  const pill = (label: string, count: number, on: boolean, onClick: () => void, key = label) => (
    <button key={key} type="button" aria-pressed={on} onClick={onClick} className={cn("flex min-h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm pointer-coarse:min-h-11", on ? "bg-primary-soft font-semibold text-primary-dark" : "hover:bg-muted")}>
      <span className="truncate">{label}</span>
      <span className="tabular-nums text-muted-foreground">{count}</span>
    </button>
  );
  const part = (title: string, body: ReactNode) => (
    <div role="group" aria-label={title}>
      <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{title}</p>
      {body}
    </div>
  );
  const narrow = (
    <>
      {choices.role.length > 0 && part("Role", choices.role.map(([v, n]) => pill(v, n, sift.role === v, () => setSift(s => ({ ...s, role: s.role === v ? undefined : v })))))}
      {choices.place.length > 0 && part("Place", choices.place.map(([v, n]) => pill(v, n, sift.place === v, () => setSift(s => ({ ...s, place: s.place === v ? undefined : v })))))}
      {choices.way.length > 0 && part("How it goes", choices.way.map(([v, n]) => pill(WAY_LABEL[v], n, sift.way === v, () => setSift(s => ({ ...s, way: s.way === v ? undefined : v })), v)))}
    </>
  );
  const canSift = choices.role.length + choices.place.length + choices.way.length > 0;
  const close = current && (
    <Suspense fallback={<Skeleton className="m-4 flex-1" />}>
      <Preview line={current} rule={rule} now={now} />
    </Suspense>
  );

  return (
    <section aria-label="Your applications" className="ds">
      <h2 className="sr-only">Your applications</h2>
      <div className="flex min-h-72 min-w-0 flex-col md:rounded-2xl md:border md:border-border md:bg-card md:p-3 lg:min-h-0">
        <div className="flex shrink-0 items-center gap-x-2 gap-y-1 pb-1.5 lg:flex-wrap">
          <div role="group" aria-label="Show" className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
            {TABS.map(tab => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={show === tab.id}
                onClick={() => onShow(tab.id)}
                className={cn("h-11 shrink-0 rounded-full px-2.5 text-sm sm:px-3 font-semibold tabular-nums", show === tab.id ? "bg-foreground text-background" : "hover:bg-muted")}
              >
                {tab.label} {of(tab.id).length}
              </button>
            ))}
          </div>
          {canSift && (
            <button type="button" onClick={() => setFilters(true)} aria-label={sifted ? `Filters, ${sifted} on` : "Filters"} className={cn("grid size-11 shrink-0 place-items-center rounded-full", sifted ? "bg-primary-soft text-primary-dark" : "hover:bg-muted")}>
              <SlidersHorizontal className="size-5" aria-hidden />
            </button>
          )}
          {entries.length >= SEARCH_FROM && (
            <Input type="search" aria-label="Find an application" placeholder="Find a role or company" value={words} onChange={e => setWords(e.target.value)} className="h-10 min-w-0 flex-1 basis-40 max-lg:hidden" />
          )}
          <Link href="/jobs/add" className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary no-underline max-lg:sr-only"><Plus className="size-4" aria-hidden />Paste a job</Link>
        </div>
        <RowList key={`${show}-${Object.values(sift).join()}`}>
          {lines.map(row)}
          {!lines.length && (
            <li className="px-5 py-6 text-center">
              <Hexa className="mx-auto h-24 w-auto" />
              <p className="mt-2 font-semibold">{typed ? `Nothing matches "${words.trim()}".` : sifted ? "Nothing matches these filters." : TABS.find(t => t.id === show)!.empty}</p>
              {sifted ? (
                <Button type="button" variant="outline" className="mt-3 h-11" onClick={() => setSift({})}>Clear filters</Button>
              ) : (
                <Button asChild variant="outline" className="mt-3 h-11"><Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Paste a job I found</Link></Button>
              )}
            </li>
          )}
          {lines.length > 0 && show === "all" && !sifted && foot}
        </RowList>
      </div>

      <Sheet open={open && !!current} onOpenChange={setOpen}>
        <SheetContent side={wide ? "right" : "bottom"} className={cn("gap-0 bg-card p-0 pt-8", wide ? "w-[32rem] sm:max-w-none" : "h-[88dvh] rounded-t-[1.5rem]")}>
          <SheetTitle className="sr-only">{current?.title}</SheetTitle>
          <SheetDescription className="sr-only">Its steps, CV and email.</SheetDescription>
          {close}
        </SheetContent>
      </Sheet>
      <Sheet open={filters} onOpenChange={setFilters}>
        <SheetContent side={wide ? "left" : "bottom"} className="gap-4 overflow-y-auto bg-card p-4 max-lg:max-h-[80dvh] max-lg:rounded-t-[1.5rem]">
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription className="sr-only">Narrow the list.</SheetDescription>
          {narrow}
          <div className="flex gap-2">
            {sifted > 0 && <Button type="button" variant="outline" className="h-12 flex-1" onClick={() => setSift({})}>Clear</Button>}
            <Button type="button" className="h-12 flex-1" onClick={() => setFilters(false)}>Show {lines.length}</Button>
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
