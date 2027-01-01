/** Every application in one list: small rows, filtered by what is happening to them. */
import AppRow from "@/components/home/AppRow";
import SendRow, { RowList, type Item } from "@/components/automation/SendRow";
import type { Moment } from "@/components/home/Stage";
import { Hexa } from "@/components/landing/Characters";
import type { Entry, Show } from "@/lib/homeLog";
import { cn } from "@/lib/utils";
import type { RouterOutputs } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "wouter";

const TABS: { id: Show; label: string; empty: string }[] = [
  { id: "all", label: "All", empty: "Nothing yet. Each application gets a line here." },
  { id: "next", label: "In line", empty: "Nothing is waiting to go." },
  { id: "you", label: "Needs you", empty: "Nothing needs you." },
  { id: "sent", label: "Sent", empty: "Nothing has gone yet." },
];
/** Below this, looking is quicker than typing. On a phone the rows need the room. */
const SEARCH_FROM = { computer: 9, phone: 20 };

export default function Log({ entries, rule, now, show, onShow, moment, byHand = [], foot }: {
  entries: Entry<Item>[];
  rule: RouterOutputs["automation"]["overview"]["rule"];
  now: Date;
  show: Show;
  onShow: (show: Show) => void;
  moment?: Moment | null;
  /** Matched jobs that take applications only on their own site. */
  byHand?: ReactNode[];
  foot?: ReactNode;
}) {
  const [words, setWords] = useState("");
  const typed = words.trim().toLowerCase();
  const name = ({ item, app }: Entry<Item>) => `${(item ?? app).title} ${(item ?? app).company}`.toLowerCase();
  const of = (group: Show) => (group === "all" ? entries : entries.filter(e => e.group === group));
  const counts = { all: entries.length, next: of("next").length, you: of("you").length + byHand.length, sent: of("sent").length };

  const rows = of(show)
    .filter(e => !typed || name(e).includes(typed))
    // What just moved stays on top until the moment has been seen.
    .sort((a, b) => Number(b.id === moment?.item.id) - Number(a.id === moment?.item.id))
    .map(e =>
      e.item ? (
        <SendRow key={e.id} item={e.item} about={e.about} rule={rule} now={now} moment={moment?.item.id === e.id ? (moment.ok ? "sent" : "failed") : undefined} />
      ) : (
        <AppRow key={e.id} app={e.app} kind={e.kind} zone={rule.timezone} now={now} />
      )
    );
  const hands = typed ? [] : show === "you" ? byHand : show === "all" ? byHand.slice(0, 3) : [];
  const empty = !rows.length && !hands.length;

  return (
    <section aria-label="Your applications" className="flex min-h-72 min-w-0 flex-col md:min-h-0">
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 pb-1">
        <h2 className="sr-only">Your applications</h2>
        <div role="group" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
          {TABS.map(tab => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={show === tab.id}
              onClick={() => onShow(tab.id)}
              className={cn("h-11 shrink-0 rounded-full px-3 text-sm font-semibold tabular-nums", show === tab.id ? "bg-foreground text-background" : "hover:bg-muted")}
            >
              {tab.label} {counts[tab.id]}
            </button>
          ))}
        </div>
        {entries.length >= SEARCH_FROM.computer && (
          <Input type="search" aria-label="Find an application" placeholder="Find a role or company" value={words} onChange={e => setWords(e.target.value)} className={cn("h-10 min-w-0 flex-1 basis-44 max-md:order-last", entries.length < SEARCH_FROM.phone && "max-md:hidden")} />
        )}
        <Link href="/jobs/add" className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary no-underline max-sm:sr-only"><Plus className="size-4" aria-hidden />Paste a job</Link>
      </div>
      <RowList key={show}>
        {rows}
        {hands}
        {empty && (
          <li className="px-5 py-6 text-center">
            <Hexa className="mx-auto h-24 w-auto" />
            <p className="mt-2 font-semibold">{typed ? `Nothing matches "${words.trim()}".` : TABS.find(t => t.id === show)!.empty}</p>
            <Button asChild variant="outline" className="mt-3 h-11"><Link href="/jobs/add"><Plus className="size-4" aria-hidden /> Paste a job I found</Link></Button>
          </li>
        )}
        {!empty && show === "all" && foot}
      </RowList>
    </section>
  );
}
