import { Briefcase, ClipboardList, FileText, MessageCircle, Mic, Scale } from "lucide-react";
import FeatureCard, { type Feature } from "./FeatureCard";
import ScrollReveal from "./ScrollReveal";
import { block, h2, lead } from "./styles";

const row = "flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2";
const line = (width: string) => <div className={`h-2 rounded-full bg-primary/20 ${width}`} />;

const FEATURES: Feature[] = [
  {
    icon: FileText,
    title: "AI resume builder",
    text: "Turn the CV you have, or your own notes, into one you can edit line by line.",
    points: ["Wording help that sticks to your facts", "A copy for each job", "Export to PDF or Word"],
    link: { label: "About the resume builder", href: "/ai-resume-builder" },
    visual: (
      <div className="space-y-2 rounded-lg bg-card p-4">
        <div className="h-3 w-1/2 rounded-full bg-primary/60" />
        {line("w-full")}
        {line("w-5/6")}
        <div className="h-3 w-1/3 rounded-full bg-primary/60" />
        {line("w-11/12")}
        {line("w-3/4")}
      </div>
    ),
  },
  {
    icon: Briefcase,
    title: "Job discovery",
    text: "Early-career tech roles from company careers pages and job listings.",
    points: ["Search and filter", "Save the ones worth a look", "Every job links to its source"],
    link: { label: "Browse jobs", href: "/jobs" },
    visual: (
      <div className="space-y-2">
        <p className={row}>Bengaluru <span>Hybrid</span></p>
        <p className={row}>Listed this week <span>Saved</span></p>
      </div>
    ),
  },
  {
    icon: Scale,
    title: "Job matching",
    text: "See how a listing compares with your profile, without a made-up percentage.",
    points: ["Skills you have and skills you don't", "Why a job was recommended", "Eligibility shown apart from skills"],
    link: { label: "How matching and tailoring work", href: "/resume-tailoring" },
    visual: (
      <div className="space-y-2">
        <p className={row}>Location <span>Meets</span></p>
        <p className={row}>Experience <span>Differs</span></p>
        <p className={row}>Skills <span>3 of 4</span></p>
      </div>
    ),
  },
  {
    icon: MessageCircle,
    title: "Career assistant",
    text: "Ask about roles, skills and next steps. It knows your profile, resume and current listings.",
    points: ["Guidance and skill suggestions", "Saved conversations", "AI answers can be wrong, so check them"],
    link: { label: "Open the assistant", href: "/assistant" },
    visual: (
      <div className="space-y-2">
        <p className="ml-auto w-fit rounded-xl bg-primary px-3 py-2 text-primary-foreground">What should I learn next?</p>
        <p className="w-fit rounded-xl bg-card px-3 py-2">Start with what your saved jobs ask for.</p>
      </div>
    ),
  },
  {
    icon: Mic,
    title: "Interview preparation",
    text: "Practise written answers to technical, HR and behavioural questions.",
    points: ["Nine topics", "AI feedback for practice, not a prediction", "Progress by topic"],
    link: { label: "Practise an interview", href: "/interview" },
    visual: (
      <div className="space-y-2">
        <p className="rounded-lg bg-card px-3 py-2">Tell me about a bug you fixed.</p>
        <p className={row}>Practice rating <span>4 of 5</span></p>
      </div>
    ),
  },
  {
    icon: ClipboardList,
    title: "Application tracker",
    text: "One list of what you're preparing, what you sent and what came back.",
    points: ["Stages from preparing to offer", "Follow-up and interview dates", "Notes on each application"],
    link: { label: "About the tracker", href: "/job-application-tracker" },
    visual: (
      <div className="space-y-2">
        <p className={row}>Applied <span>2</span></p>
        <p className={row}>Interview <span>1</span></p>
      </div>
    ),
  },
];

/** The first and last cards are wide, so the four between sit two by two. */
const WIDE = new Set(["AI resume builder", "Application tracker"]);

export default function FeatureSection() {
  return (
    <section id="features" aria-labelledby="features-title" className={block}>
      <h2 id="features-title" className={h2}>Six tools that share what you've told them</h2>
      <p className={lead}>Add your skills once. The resume, matching, assistant and tracker all use them.</p>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {FEATURES.map((feature, i) => {
          const wide = WIDE.has(feature.title);
          return (
            <ScrollReveal key={feature.title} delay={(i % 2) * 80} className={wide ? "md:col-span-2" : ""}>
              <FeatureCard {...feature} wide={wide} />
            </ScrollReveal>
          );
        })}
      </div>
    </section>
  );
}
