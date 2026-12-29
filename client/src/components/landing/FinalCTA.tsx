import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import AnimatedBackground from "./AnimatedBackground";
import { block, press } from "./styles";

export default function FinalCTA() {
  return (
    <section aria-labelledby="cta-title" className="relative isolate overflow-hidden bg-[#1D1D1F] text-white">
      <AnimatedBackground onDark />
      <div className={`${block} text-center`}>
        <h2 id="cta-title" className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Your next career move starts here.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-white/80">
          Build a stronger resume, discover opportunities and take control of your career journey.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild className={`h-12 bg-white px-7 text-base text-[#1D1D1F] hover:bg-white/90 ${press}`}>
            <Link href="/register">Get started with HexaCV</Link>
          </Button>
          <Button asChild variant="outline" className={`h-12 border-white/40 bg-transparent px-7 text-base text-white hover:bg-white/10 hover:text-white ${press}`}>
            <a href="#product">Explore the platform</a>
          </Button>
        </div>
      </div>
    </section>
  );
}
