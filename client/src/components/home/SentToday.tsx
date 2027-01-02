/** What Hexa did today, in one line: how many went, and to whom. */
import type { Item } from "@/components/automation/SendRow";
import { shortCompany, timeOf } from "@/lib/agentHome";
import { Check } from "lucide-react";

export default function SentToday({ items, test, zone, onSee }: { items: Item[]; test: boolean; zone: string; onSee: () => void }) {
  const [last] = items;
  const names = Array.from(new Set(items.map(i => shortCompany(i.company))));
  return (
    <button type="button" onClick={onSee} className="flex min-h-12 w-full shrink-0 items-center gap-3 rounded-2xl bg-primary-soft px-4 py-2 text-left text-sm text-primary-dark active:scale-[0.99]">
      <Check className="size-5 shrink-0" strokeWidth={3} aria-hidden />
      <span className="min-w-0 flex-1">
        <b className="block font-bold">{test ? `${items.length} test ${items.length === 1 ? "email" : "emails"} came to you today` : `Hexa sent ${items.length} today`}</b>
        <span className="block truncate">{test ? "For " : "To "}{names.join(", ")}. Last at {timeOf(last.sentAt!, zone)}.</span>
      </span>
      <span className="shrink-0 font-semibold underline underline-offset-4">See CVs</span>
    </button>
  );
}
