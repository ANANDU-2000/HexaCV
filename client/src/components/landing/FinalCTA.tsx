import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import { wrap } from "./styles";

/** Black, and joined to the footer beneath it. */
export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="bg-black text-white">
      <div className={`${wrap} flex flex-col items-start gap-8 py-16 md:py-24 lg:flex-row lg:items-end lg:justify-between`}>
        <h2 id="cta-title" className="type-section max-w-[18ch]">Your next career move starts here.</h2>
        <Button asChild className="h-12 w-full bg-white px-7 text-base text-black hover:bg-white/90 sm:w-auto md:h-12 md:text-base">
          <Link href="/register">Get Started Free</Link>
        </Button>
      </div>
    </section>
  );
}
