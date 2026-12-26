import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { AssistantDemo, MatchDemo, TailorDemo, TrackerDemo } from "./demos";
import ScrollReveal from "./ScrollReveal";
import { block, h2, lead } from "./styles";

const VIEWS = [
  { id: "resume", label: "Resume editor", title: "You approve every change", text: "Compare the new wording with yours and keep whichever is true to you. Lines that add a skill or number you never wrote are dropped.", demo: <TailorDemo /> },
  { id: "assistant", label: "Assistant", title: "Ask about your own situation", text: "Answers use your profile and resume, and job cards only ever come from real listings.", demo: <AssistantDemo /> },
  { id: "jobs", label: "Job discovery", title: "Know where you stand before applying", text: "Location, work mode and experience are checked, and the skills a listing names are compared with yours.", demo: <MatchDemo /> },
  { id: "tracker", label: "Application tracker", title: "Nothing slips", text: "Each application keeps its stage, dates and notes.", demo: <TrackerDemo /> },
];

export default function ProductShowcase() {
  return (
    <section id="product" aria-labelledby="product-title" className="border-y border-border bg-muted">
      <div className={block}>
        <h2 id="product-title" className={h2}>Look inside before you sign up</h2>
        <p className={lead}>The real interface, filled with demonstration data.</p>
        <ScrollReveal className="mt-8">
          <Tabs defaultValue="resume">
            <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-card p-1 sm:w-auto">
              {VIEWS.map(view => (
                <TabsTrigger key={view.id} value={view.id} className="min-h-11 flex-1 px-4 sm:flex-none">
                  {view.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {VIEWS.map(view => (
              <TabsContent key={view.id} value={view.id} className="mt-6">
                <div className="rise-in grid items-start gap-8 lg:grid-cols-[1fr_1.4fr]">
                  <div>
                    <h3 className="font-display text-2xl font-semibold">{view.title}</h3>
                    <p className="mt-2 text-muted-foreground">{view.text}</p>
                  </div>
                  <figure className="m-0 rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-float)] sm:min-h-[22rem] sm:p-7">
                    {view.demo}
                    <figcaption className="mt-5 border-t border-border pt-3 text-xs text-muted-foreground">
                      Demonstration data. Not real people, jobs or employers.
                    </figcaption>
                  </figure>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </ScrollReveal>
      </div>
    </section>
  );
}
