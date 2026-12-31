import ScrollReveal from "./ScrollReveal";
import { block, h2, lead } from "./styles";

const STEPS = [
  { title: "Add your CV", text: "Upload it or write it here. You check what was read before it is used." },
  { title: "Choose a job", text: "Search HexaCV's listings, or paste one you found somewhere else." },
  { title: "Prepare the application", text: "Accept or dismiss each suggested change, then download or send." },
  { title: "Keep going", text: "Record what happened, follow up on time and practise for the interview." },
];

/** Four real steps, in order, each a little higher than the last. */
export default function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-16 border-y border-border bg-muted">
      <div className={block}>
        <h2 id="how-title" className={h2}>From your CV to the interview</h2>
        <p className={lead}>Four steps. You stay in charge of each one.</p>
        <ol className="mt-12 grid list-none gap-4 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4 lg:items-end">
          {STEPS.map(({ title, text }, i) => (
            <li
              key={title}
              className="lg:-translate-y-[var(--rise)]"
              style={{ "--rise": `${i * 18}px` } as React.CSSProperties}
            >
              <ScrollReveal delay={i * 70} className="h-full rounded-2xl border border-border bg-card p-6">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-base font-bold text-primary-foreground">{i + 1}</span>
              <h3 className="mt-5 text-lg font-bold tracking-tight">{title}</h3>
              <p className="mt-1.5 text-base text-muted-foreground">{text}</p>
              </ScrollReveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
