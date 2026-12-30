import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import { block } from "./styles";

export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="border-t border-border bg-[color:var(--surface-warm)]">
      <div className={`${block} text-center md:py-24`}>
        <h2
          id="cta-title"
          className="mx-auto max-w-[22ch] font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.65rem]"
        >
          Your career deserves more than another job tracker.
        </h2>
        <p className="mx-auto mt-3 max-w-[46ch] text-[16px] text-muted-foreground">
          One profile. One calm agent. A more organized job search.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Button asChild size="lg" className="h-10 px-5">
            <Link href="/onboarding">Start free with my CV</Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-10 bg-card px-5">
            <Link href="/jobs">Browse India jobs</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
