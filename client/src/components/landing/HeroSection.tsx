import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import HeroVisual from "./HeroVisual";
import { wrap } from "./styles";

export default function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="bg-gradient-to-b from-highlight-wash to-background">
      <div className={`${wrap} grid items-center gap-x-14 gap-y-12 pb-16 pt-10 md:pb-24 md:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]`}>
        <div>
          <h1 id="hero-title" className="type-display">
            Your next career move starts with intelligence.
          </h1>
          <p className="type-lead mt-6 max-w-[34rem]">
            Discover relevant opportunities, build stronger resumes, prepare for interviews and organise your career
            journey in one connected workspace.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/onboarding">Get started free</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#features">Explore features</a>
            </Button>
          </div>
          <p className="mt-5 text-[15px] text-muted-foreground">
            Bring the CV you have. No card needed, and nothing is sent unless you say so.
          </p>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}
