import { Link } from "wouter";
import { HighFive } from "./Characters";
import { sunButton, wrap } from "./styles";

export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="overflow-hidden bg-loud text-white">
      <div className={`${wrap} grid items-end gap-x-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]`}>
        <div className="py-12 md:py-20">
          <h2 id="cta-title" className="loud-1">Tonight, <b>let it apply.</b></h2>
          <Link href="/onboarding" className={`mt-7 ${sunButton}`}>Start free</Link>
        </div>
        <HighFive className="mx-auto w-full max-w-sm md:max-w-none" />
      </div>
    </section>
  );
}
