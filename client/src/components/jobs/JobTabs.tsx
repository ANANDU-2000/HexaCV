import { cn } from "@/lib/utils";
import { Link } from "wouter";

const TABS = [
  { id: "fits", href: "/jobs?show=fits", label: "Fits me" },
  { id: "all", href: "/jobs", label: "All jobs" },
  { id: "saved", href: "/jobs?show=saved", label: "Saved" },
] as const;

/** The three filters of Jobs. */
export default function JobTabs({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="Find jobs" className="mt-2 flex gap-6 sm:mt-5 border-b border-border">
      {TABS.map(tab => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "-mb-px flex min-h-11 min-w-11 items-center justify-center border-b-2 text-[15px] font-semibold no-underline",
            tab.id === active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
