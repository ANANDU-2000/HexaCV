import { useState } from "react";
import { AssistantDemo, MatchDemo, TailorDemo, TrackerDemo } from "./demos";
import { block, h2, lead } from "./styles";

const VIEWS = [
  { id: "resume", label: "My CV", title: "You approve every wording change", text: "Compare suggested bullets directly beside yours. Anything unsupported by your source CV is dropped automatically.", demo: <TailorDemo /> },
  { id: "jobs", label: "Find Jobs", title: "Eligibility kept separate from skills", text: "Location, experience and work mode are checked honestly alongside the exact skills named in each listing.", demo: <MatchDemo /> },
  { id: "tracker", label: "Applications", title: "Queue and tracker in one table", text: "Review pending emails before they go out, track sent roles and set follow-up dates in one calm view.", demo: <TrackerDemo /> },
  { id: "assistant", label: "Assistant", title: "Grounded in your real profile", text: "Ask what to improve or target next. Job cards come only from real open listings.", demo: <AssistantDemo /> },
] as const;

export default function ProductShowcase() {
  const [activeId, setActiveId] = useState<(typeof VIEWS)[number]["id"]>("resume");
  const current = VIEWS.find(v => v.id === activeId) ?? VIEWS[0];

  return (
    <section id="product" aria-labelledby="product-title" className="border-t border-border bg-background">
      <div className={block}>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 id="product-title" className={h2}>Inside the workspace</h2>
            <p className={lead}>The actual interface components, populated with demonstration data.</p>
          </div>
          <div role="tablist" aria-label="Workspace previews" className="flex gap-5 overflow-x-auto border-b border-border md:border-b-0">
            {VIEWS.map(view => {
              const active = view.id === activeId;
              return (
                <button
                  key={view.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveId(view.id)}
                  className={`relative shrink-0 pb-2.5 text-sm font-medium transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {view.label}
                  {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" aria-hidden />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid items-center gap-8 rounded-2xl border border-border bg-muted p-4 sm:p-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <h3 className="font-display text-xl font-semibold text-foreground sm:text-2xl">{current.title}</h3>
            <p className="mt-2 max-w-[40ch] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">{current.text}</p>
          </div>
          <figure className="m-0 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-float)] sm:min-h-[18rem] sm:p-6">
            {current.demo}
            <figcaption className="mt-5 border-t border-[color:var(--border-subtle)] pt-3 text-xs text-muted-foreground">
              Demonstration data. Not real people, jobs or employers.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
