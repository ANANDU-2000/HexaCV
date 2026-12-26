import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
import AnimatedBackground from "./AnimatedBackground";
import HeroVisual from "./HeroVisual";
import { press, textLink, wrap } from "./styles";

export default function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <AnimatedBackground />
      <div className={`${wrap} grid items-center gap-12 pb-16 pt-10 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pb-24`}>
        <div>
          <h1
            id="hero-title"
            className="settle-in font-display text-[2.5rem] font-bold leading-[1.04] tracking-tight text-balance sm:text-6xl lg:text-[4rem]"
          >
            Build your future. One smart career move at a time.
          </h1>
          <p className="settle-in mt-5 max-w-xl text-lg text-muted-foreground" style={{ animationDelay: "90ms" }}>
            Create professional resumes, discover opportunities, prepare for interviews and grow your career with AI tools
            that work from your own experience.
          </p>
          <div className="rise-in mt-8 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "180ms" }}>
            <Button asChild variant="accent" className={`h-12 px-6 text-base ${press}`}>
              <Link href="/builder/target">Build my resume free</Link>
            </Button>
            <Button asChild variant="outline" className={`h-12 px-6 text-base ${press}`}>
              <a href="#features">Explore features</a>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Your career journey, powered by intelligent tools. Nothing is sent to an employer without you.
          </p>
          <Link href="/jobs" className={textLink}>
            Or browse jobs without an account <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}
