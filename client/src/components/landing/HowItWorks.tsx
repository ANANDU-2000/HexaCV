import { block, h2 } from "./styles";

const STEPS = [
  { title: "Create your profile", text: "Add your experience, education, skills and the kind of work you want." },
  { title: "Build your CV", text: "Upload or write it, then improve it line by line." },
  { title: "Discover opportunities", text: "Browse jobs and see how your skills compare." },
  { title: "Prepare and apply", text: "Practise, apply on the employer's site and track the outcome." },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className={block}>
      <h2 id="how-title" className={h2}>How it works</h2>
      <ol className="mt-10 grid list-none p-0 lg:mt-14 lg:grid-cols-4">
        {STEPS.map(({ title, text }, i) => (
          <li key={title} className="relative pb-8 pl-14 last:pb-0 lg:pb-0 lg:pl-0 lg:pr-8">
            {/* The line runs down on phones and across on wide screens. */}
            {i < STEPS.length - 1 && (
              <span aria-hidden className="absolute bottom-0 left-4 top-10 w-px bg-border lg:bottom-auto lg:left-12 lg:right-3 lg:top-4 lg:h-px lg:w-auto" />
            )}
            <span className="absolute left-0 top-0 flex size-8 items-center justify-center rounded-full border border-primary text-sm font-semibold text-primary lg:static">
              {i + 1}
            </span>
            <h3 className="pt-0.5 text-lg font-semibold tracking-tight lg:pt-5">{title}</h3>
            <p className="mt-1 text-base text-muted-foreground">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
