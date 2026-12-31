/** The frames signed-in pages are built from. See docs/design/HEXACV_DESIGN_SYSTEM.md, "Layout". */
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function PageHead({ title, intro, kicker, actions }: { title: ReactNode; intro?: ReactNode; kicker?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {kicker && <p className="mb-1 text-sm text-muted-foreground">{kicker}</p>}
        <h1 className="type-page">{title}</h1>
        {intro && <p className="mt-1.5 max-w-[65ch] text-base text-muted-foreground">{intro}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap gap-2 sm:w-auto">{actions}</div>}
    </header>
  );
}

/** Name and reason on the left, controls or data on the right, a hairline above. */
export function Section({ title, note, id, className, children }: { title: ReactNode; note?: ReactNode; id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("grid gap-x-12 gap-y-4 border-t border-border py-8 lg:grid-cols-[240px_minmax(0,1fr)]", className)}>
      <div>
        <h2 className="type-title">{title}</h2>
        {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** Work on the left, 320px of facts on the right; the facts follow the work on a phone. */
export function WithAside({ aside, children }: { aside: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">{children}</div>
      <aside className="min-w-0 space-y-8">{aside}</aside>
    </div>
  );
}
