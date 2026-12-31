/** What the product does, in three verbs. */
import { FindArt, ProgressArt, TailorArt } from "@/shared/ui/Illustrations";
import { block, h2, lead } from "./styles";

const STEPS = [
  { art: FindArt, name: "Find", text: "Openings compared with your profile, and the reason each one fits or doesn't." },
  { art: TailorArt, name: "Tailor", text: "Your CV worded for the job in front of you, one suggestion at a time." },
  { art: ProgressArt, name: "Follow through", text: "Stages, dates, notes and interview practice, from first draft to offer." },
];

export default function ValueStrip() {
  return (
    <section aria-labelledby="value-title" className="border-y border-border bg-background">
      <div className={block}>
        <div className="grid gap-x-16 lg:grid-cols-2 lg:items-end">
          <h2 id="value-title" className={h2}>Fewer applications. Better ones.</h2>
          <p className={lead}>
            Everything starts from one profile, so your resume, your job matches and your interview practice all work
            from the same facts.
          </p>
        </div>
        <ul className="mt-12 grid list-none gap-y-10 md:grid-cols-3">
          {STEPS.map(({ art: Art, name, text }) => (
            <li key={name} className="md:border-l md:border-border md:px-8 md:first:border-l-0 md:first:pl-0">
              <Art className="-ml-2" />
              <h3 className="mt-4 text-2xl font-bold tracking-tight">{name}</h3>
              <p className="mt-1.5 max-w-[34ch] text-base text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
