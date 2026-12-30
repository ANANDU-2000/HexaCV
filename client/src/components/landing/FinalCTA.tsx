import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import { wrap } from "./styles";

/** The one dark block on the page, crossed by the line from the mark. */
export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="bg-background pb-16 md:pb-24">
      <div className={wrap}>
        <div className="dark relative isolate overflow-hidden rounded-3xl bg-background px-6 py-14 text-foreground sm:px-14 md:py-20">
          <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="absolute inset-0 -z-10 h-full w-full" aria-hidden focusable="false">
            <path d="M560 400 1200 150" fill="none" stroke="var(--primary)" strokeWidth="26" vectorEffect="non-scaling-stroke" opacity=".22" />
          </svg>
          <h2 id="cta-title" className="type-section max-w-[18ch]">Start with the CV you already have.</h2>
          <p className="type-lead mt-4 max-w-[46ch]">Add it once, see which jobs suit you, and take the next step today.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg"><Link href="/onboarding">Get started free</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/jobs">Browse jobs</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}
