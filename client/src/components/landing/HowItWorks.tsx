import { FileText, Search, Send, UserRound } from "lucide-react";
import ScrollReveal from "./ScrollReveal";
import { block, h2 } from "./styles";

const STEPS = [
  { icon: UserRound, title: "Create your profile", text: "Add your experience, education, skills and the kind of work you want." },
  { icon: FileText, title: "Build your resume", text: "Upload or write it, then improve it line by line." },
  { icon: Search, title: "Discover opportunities", text: "Browse jobs and see how your skills compare." },
  { icon: Send, title: "Prepare and apply", text: "Practise, apply on the employer's site and track the outcome." },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className={block}>
      <h2 id="how-title" className={h2}>How it works</h2>
      <ol className="mt-10 grid list-none p-0 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative pb-8 pl-16 last:pb-0 lg:pb-0 lg:pl-0 lg:pr-6">
            {/* The line runs down on phones and across on wide screens. */}
            {i < STEPS.length - 1 && (
              <span aria-hidden className="absolute bottom-0 left-[1.35rem] top-12 w-px bg-border lg:bottom-auto lg:left-14 lg:right-2 lg:top-[1.4rem] lg:h-px lg:w-auto" />
            )}
            <ScrollReveal delay={i * 100}>
              <span className="absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full bg-primary font-display text-lg font-semibold text-primary-foreground lg:static">
                {i + 1}
              </span>
              <h3 className="flex items-center gap-2 pt-2 font-display text-lg font-semibold lg:pt-5">
                <Icon className="h-4 w-4 text-primary" aria-hidden />
                {title}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </ScrollReveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
