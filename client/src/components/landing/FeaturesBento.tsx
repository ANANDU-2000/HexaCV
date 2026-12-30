import { Link } from "wouter";
import {
  Briefcase,
  Chrome,
  ChevronRight,
  FileCheck2,
  MailCheck,
  MessageSquare,
  Send,
  TrendingUp,
  Target,
} from "lucide-react";
import { block } from "./styles";

const FEATURES = [
  {
    icon: Briefcase,
    color: "bg-[#E8F2FF] text-[#0071E3] dark:bg-[#0071E3]/20 dark:text-[#2997FF]",
    title: "Verified direct ATS jobs",
    text: "1,950+ live openings across tech, business, sales, HR, finance & marketing — pulled from Greenhouse, Lever, Ashby & SmartRecruiters with scam shields.",
    href: "/jobs",
    cta: "Browse jobs",
    wide: true,
  },
  {
    icon: FileCheck2,
    color: "bg-[#E6F7EF] text-[#059669] dark:bg-[#059669]/20 dark:text-[#34D399]",
    title: "Grounded CV & ATS check",
    text: "Compare your CV word-for-word against a real JD. Missing skills are flagged as gaps — never invented.",
    href: "/cv",
    cta: "Open My CV",
  },
  {
    icon: MailCheck,
    color: "bg-[#F3E8FF] text-[#7E22CE] dark:bg-[#7E22CE]/20 dark:text-[#C084FC]",
    title: "Auto Apply via your Gmail",
    text: "Uses narrow gmail.send permission only. Edit, pause or cancel any queued email before it leaves your inbox.",
    href: "/auto-apply",
    cta: "How Auto Apply works",
  },
  {
    icon: Send,
    color: "bg-[#FFF4E5] text-[#C26400] dark:bg-[#C26400]/20 dark:text-[#FBBF24]",
    title: "Manual follow-up drafts",
    text: "Follow up on older sent applications cleanly with one-click grounded drafts — no spam loops.",
    href: "/applications",
    cta: "See Applications",
  },
  {
    icon: MessageSquare,
    color: "bg-[#E8F2FF] text-[#0066CC] dark:bg-[#0066CC]/20 dark:text-[#60A5FA]",
    title: "Interview Studio",
    text: "Practice role-specific questions with honest AI feedback tuned to your real projects and experience.",
    href: "/interview",
    cta: "Practice now",
  },
  {
    icon: Target,
    color: "bg-[#FCE7F3] text-[#BE185D] dark:bg-[#BE185D]/20 dark:text-[#F472B6]",
    title: "Skill gaps & 30/60/90 roadmap",
    text: "See which skills actually unlock your target roles and follow a focused weekly learning plan.",
    href: "/career-gaps",
    cta: "Explore roadmap",
  },
  {
    icon: TrendingUp,
    color: "bg-[#E6F7EF] text-[#047857] dark:bg-[#047857]/20 dark:text-[#6EE7B7]",
    title: "India hiring snapshot",
    text: "Live counts of active roles, top skills and cities based on verified listings in our index.",
    href: "/market",
    cta: "View snapshot",
  },
  {
    icon: Chrome,
    color: "bg-[#F4F4F5] text-[#1D1D1F] dark:bg-white/10 dark:text-white",
    title: "Chrome & Edge Co-Pilot",
    text: "Save any job form and prefill safe fields directly inside your browser — passwords & Aadhaar are always blocked.",
    href: "/onboarding",
    cta: "Get started",
    wide: true,
  },
];

export default function FeaturesBento() {
  return (
    <section id="features" aria-labelledby="features-title" className="border-t border-border-subtle bg-surface-warm">
      <div className={block}>
        <div className="max-w-[58ch]">
          <p className="text-[13px] font-semibold tracking-[-0.01em] text-primary">Everything built. Nothing hidden.</p>
          <h2
            id="features-title"
            className="mt-2 font-display text-[1.95rem] font-semibold leading-[1.08] tracking-[-0.028em] text-foreground sm:text-[2.6rem]"
          >
            Every real tool from first CV to interview call.
          </h2>
          <p className="mt-3 text-[16px] leading-[1.5] text-muted-foreground">
            One quiet workspace replacing scattered job sheets, resume copies and browser tabs.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, color, title, text, href, cta, wide }) => (
            <Link
              key={title}
              href={href}
              className={`apple-card apple-card-hover apple-chevron-link group flex flex-col justify-between border border-border-subtle bg-card p-6 no-underline ${
                wide ? "lg:col-span-2" : ""
              }`}
            >
              <div>
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${color}`} aria-hidden>
                  <Icon className="h-5 w-5" strokeWidth={1.9} />
                </div>
                <h3 className="mt-4 font-display text-[19px] font-semibold tracking-[-0.02em] text-foreground">
                  {title}
                </h3>
                <p className="mt-2 max-w-[52ch] text-[14.5px] leading-[1.52] text-muted-foreground">{text}</p>
              </div>
              <span className="mt-5 inline-flex items-center gap-0.5 text-[13.5px] font-medium text-primary">
                {cta}
                <ChevronRight className="apple-chevron h-3.5 w-3.5" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
