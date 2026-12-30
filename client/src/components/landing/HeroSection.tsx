import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import ProductView from "./ProductView";
import { textLink, wrap } from "./styles";

export default function HeroSection() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate">
      <div className={`${wrap} pt-12 text-center md:pt-20`}>
        <h1 id="hero-title" className="type-display">
          <span className="block">Every Career Move.</span> <span className="block">One Intelligent Workspace.</span>
        </h1>
        <p className="type-lead mx-auto mt-6 max-w-[40rem] text-balance">
          Build a stronger resume, discover relevant opportunities, prepare for interviews and organise your career
          journey with HexaCV.
        </p>
        <div className="mx-auto mt-8 flex max-w-sm flex-col justify-center gap-3 sm:max-w-none sm:flex-row">
          <Button asChild className="h-12 px-6 text-base md:h-12 md:text-base">
            <Link href="/register">Get Started Free</Link>
          </Button>
          <Button asChild variant="secondary" className="h-12 px-6 text-base md:h-12 md:text-base">
            <a href="#product">Explore HexaCV</a>
          </Button>
        </div>
        <Link href="/jobs" className={`mt-2 ${textLink}`}>Browse jobs without an account</Link>
      </div>
      {/* The pale band starts halfway down the product view, so the frame joins the two. */}
      <div id="product" className="relative scroll-mt-20 pb-14 pt-8 md:pb-20 md:pt-12">
        <div aria-hidden className="absolute inset-x-0 bottom-0 top-1/2 -z-10 border-b border-border bg-muted" />
        <div className={`${wrap} rise-in`}>
          <ProductView />
        </div>
      </div>
    </section>
  );
}
