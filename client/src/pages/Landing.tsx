import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { MatchDemo, TailorDemo, TrackerDemo } from "@/components/landing/ProductDemos";
import LandingFaq from "@/components/landing/LandingFaq";
import PricingTeaser from "@/components/landing/PricingTeaser";
import ResumeStart from "@/components/landing/ResumeStart";
import { HOME_FAQ, HOME_META } from "@/lib/marketing";
import SiteFooter from "@/shared/layout/SiteFooter";
import SiteHeader from "@/shared/layout/SiteHeader";
import { Button } from "@/shared/ui/button";

const heading = "font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl";
const section = "mx-auto w-full max-w-6xl px-4 py-16 sm:px-8 md:py-20";

/** Words on one side, the product on the other; stacked on phones. */
function Feature({
  title,
  text,
  points,
  link,
  demo,
  flip,
}: {
  title: string;
  text: string;
  points: string[];
  link: { label: string; href: string };
  demo: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <section className={`${section} grid items-center gap-8 md:grid-cols-2 md:gap-14`}>
      <div className={flip ? "md:order-2" : ""}>
        <h2 className={heading}>{title}</h2>
        <p className="mt-3 text-muted-foreground">{text}</p>
        <ul className="mt-5 space-y-2 text-sm">
          {points.map(point => (
            <li key={point} className="border-l-2 border-primary/30 pl-3">
              {point}
            </li>
          ))}
        </ul>
        <Link href={link.href} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary no-underline">
          {link.label} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      {demo}
    </section>
  );
}

const STEPS = [
  { title: "Say what you have", text: "Your skills, cities, work mode and years of experience. It takes a few minutes." },
  { title: "See how each job compares", text: "Location, work mode and experience, plus the skills the listing names." },
  { title: "Apply with the gaps in view", text: "Choose the roles worth your time, prepare for them and keep track." },
];

export default function Landing() {
  useEffect(() => {
    document.title = HOME_META.title;
  }, []);

  return (
    <div className="bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />

      <main>
        <section aria-label="Hero" className={`${section} grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]`}>
          <div>
            <p className="text-sm font-semibold text-primary">For early-career tech roles in India</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              Find work that fits. Apply with confidence.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              Discover relevant opportunities, understand how well they match your experience, and prepare better
              applications without repeating the same work.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="accent" className="h-12 px-6 text-base">
                <Link href="/jobs">Find jobs that fit me</Link>
              </Button>
              <Button asChild variant="outline" className="h-12 px-6 text-base">
                <a href="#how-it-works">Explore how it works</a>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Free to start. You apply on the employer's site; nothing is sent without you.
            </p>
          </div>
          <MatchDemo />
        </section>

        <section id="how-it-works" className="scroll-mt-16 border-y border-border bg-card">
          <div className={section}>
            <h2 className={heading}>Know why a job matches before you apply.</h2>
            <ol className="mt-8 grid list-none gap-6 p-0 md:grid-cols-3">
              {STEPS.map((step, i) => (
                <li key={step.title} className="border-t-2 border-primary pt-4">
                  <span className="text-sm font-semibold text-primary">Step {i + 1}</span>
                  <h3 className="mt-1 font-display text-lg">{step.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-sm text-muted-foreground">
              No percentage scores: you see the checks themselves, and can ask for a plain explanation.
            </p>
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>Stop spending your evenings applying to jobs that don't fit.</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Search early-career tech jobs from company careers pages. Filter by city, remote or hybrid, and how recently
            each was listed, then save the ones worth a closer look.
          </p>
          <Button asChild variant="outline" className="mt-5 h-11">
            <Link href="/jobs">
              Browse jobs <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </section>

        <Feature
          title="Your experience deserves a more thoughtful application."
          text="Tailor your CV to one job and draft the cover letter and form answers from what you have actually done."
          points={[
            "You approve every change.",
            "Lines that add a skill or number you never wrote are dropped.",
            "Download the PDF and submit it on the employer's site.",
          ]}
          link={{ label: "How resume tailoring works", href: "/resume-tailoring" }}
          demo={<TailorDemo />}
        />

        <Feature
          flip
          title="Keep every application organized."
          text="One list of what you are preparing, what you sent and what came back."
          points={["Stages from preparing to offer.", "Notes and follow-up dates.", "Jobs from other sites too."]}
          link={{ label: "About the application tracker", href: "/job-application-tracker" }}
          demo={<TrackerDemo />}
        />

        <section className="border-y border-border bg-muted">
          <div className={section}>
            <h2 className={heading}>Free to start, one simple pass</h2>
            <div className="mt-8">
              <PricingTeaser />
            </div>
          </div>
        </section>

        <section className={`${section} grid gap-8 md:grid-cols-2 md:gap-14`}>
          <div>
            <h2 className={heading}>Already have a CV?</h2>
            <p className="mt-3 text-muted-foreground">
              Start with it. HexaCV arranges it into sections you can edit, tailor and export.
            </p>
            <Link href="/ai-resume-builder" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary no-underline">
              About the resume builder <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <ResumeStart />
        </section>

        <section aria-label="Questions" className={`${section} max-w-3xl`}>
          <h2 className={`${heading} mb-6`}>Honest answers</h2>
          <LandingFaq items={HOME_FAQ} />
        </section>

        <section className="bg-primary text-primary-foreground">
          <div className={`${section} text-center`}>
            <h2 className={heading}>See which jobs fit you</h2>
            <p className="mx-auto mt-3 max-w-xl text-primary-foreground/80">
              Browse without an account. Add your skills when you want the comparison.
            </p>
            <Button asChild variant="accent" className="mt-6 h-12 px-6 text-base">
              <Link href="/jobs">Find jobs that fit me</Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
