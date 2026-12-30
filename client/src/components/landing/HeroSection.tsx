import { Link } from "wouter";
import { ChevronRight } from "lucide-react";
import { Button } from "@/shared/ui/button";
import HeroVisual from "./HeroVisual";
import { wrap } from "./styles";

const TRUST_LINE = "Zero invented skills · No portal password bots · Sends counted only after Gmail accepts";

export default function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="bg-background">
      <div className={`${wrap} pb-16 pt-12 text-center md:pb-24 md:pt-16`}>
        <p className="settle-in inline-flex items-center gap-2 rounded-full border border-border-subtle bg-muted px-3.5 py-1 text-[12px] font-medium tracking-[-0.01em] text-foreground/80">
          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--verified-green)]" aria-hidden />
          1,950+ live direct ATS openings across India
        </p>

        <h1
          id="hero-title"
          className="settle-in mx-auto mt-5 max-w-[18ch] font-display text-[2.45rem] font-semibold leading-[1.04] tracking-[-0.032em] text-foreground sm:text-[3.5rem] lg:text-[4.25rem]"
        >
          We find &amp; apply.
          <span className="block text-muted-foreground">You stay ready for the call.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[54ch] text-[16px] leading-[1.5] tracking-[-0.012em] text-muted-foreground sm:text-[18px]">
          Upload your CV once. HexaCV matches verified roles across business, sales, HR, finance &amp; tech, tailors your
          resume honestly, and sends through your own Gmail.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button
            asChild
            size="lg"
            className="apple-pill h-11 w-full bg-primary px-6 text-[15px] font-medium text-primary-foreground hover:bg-[var(--primary-hover)] sm:w-auto"
          >
            <Link href="/onboarding">Start free with my CV</Link>
          </Button>
          <a
            href="#how-it-works"
            className="apple-chevron-link apple-press inline-flex h-11 items-center justify-center gap-1 rounded-full px-5 text-[15px] font-medium text-primary no-underline hover:bg-muted/70"
          >
            See how it works
            <ChevronRight className="apple-chevron h-4 w-4" aria-hidden />
          </a>
        </div>

        <p className="mt-4 text-[12px] text-muted-foreground">
          {TRUST_LINE} ·{" "}
          <Link href="/jobs" className="apple-chevron-link inline-flex items-center gap-0.5 font-medium text-primary no-underline hover:underline">
            Browse verified jobs <ChevronRight className="apple-chevron h-3 w-3" aria-hidden />
          </Link>
        </p>

        <div className="mx-auto mt-12 max-w-[1000px] text-left">
          <HeroVisual />
        </div>
      </div>
    </section>
  );
}
