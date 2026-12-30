import { Link } from "wouter";
import { Briefcase, ChevronRight, FileText, MessageCircle, Mic, Send, Target } from "lucide-react";
import { block, h2, lead } from "./styles";

const TOOLS = [
  { icon: FileText, name: "CV builder", text: "Turn the CV you have, or your own notes, into one you can edit line by line.", href: "/ai-resume-builder" },
  { icon: Briefcase, name: "Job discovery", text: "Early-career tech roles, each linked to where it was listed.", href: "/jobs" },
  { icon: Send, name: "Application tracker", text: "What you're preparing, what you sent and what came back.", href: "/job-application-tracker" },
  { icon: Mic, name: "Interview practice", text: "Written answers to technical, HR and behavioural questions, with feedback.", href: "/interview" },
  { icon: Target, name: "Skill gaps", text: "What your saved jobs ask for that your profile doesn't show yet.", href: "/gaps" },
  { icon: MessageCircle, name: "Assistant", text: "Ask about roles and next steps. It knows your profile, CV and current listings.", href: "/assistant" },
];

export default function FeatureSection() {
  return (
    <section id="features" aria-labelledby="features-title" className={`${block} grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]`}>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 id="features-title" className={h2}>Tell it once. Every tool knows.</h2>
        <p className={lead}>
          Your profile feeds the CV, the matching, the assistant and the tracker, so you stop typing the same facts into
          six different places.
        </p>
      </div>
      <ul className="list-none divide-y divide-border border-y border-border">
        {TOOLS.map(({ icon: Icon, name, text, href }) => (
          <li key={name}>
            <Link href={href} className="group flex items-start gap-4 py-5 text-foreground no-underline sm:px-2">
              <Icon className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold tracking-tight group-hover:text-primary">{name}</span>
                <span className="mt-0.5 block text-base text-muted-foreground">{text}</span>
              </span>
              <ChevronRight className="mt-1 size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
