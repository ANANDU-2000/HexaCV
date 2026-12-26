import { cn } from "@/lib/utils";
import { Link } from "wouter";

const TABS = [
  { id: "all", href: "/jobs", label: "All" },
  { id: "for-you", href: "/recommended", label: "For you" },
  { id: "saved", href: "/saved", label: "Saved" },
] as const;

/** The three views of Find Jobs. */
export default function JobTabs({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <nav aria-label="Find jobs" className="mb-3 flex gap-1 border-b border-border">
      {TABS.map(tab => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center border-b-2 px-4 text-sm font-medium no-underline",
            tab.id === active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
