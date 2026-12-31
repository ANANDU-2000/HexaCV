import { Link } from "wouter";
import { rupees } from "@shared/plans";
import { usePlanOffers } from "./PlanTable";
import ProductVideo, { SPOKEN } from "./ProductVideo";
import { sunButton, wrap } from "./styles";

export default function HeroSection() {
  const { offers } = usePlanOffers();
  const first = offers.find(offer => offer.hasSends);
  return (
    <section aria-labelledby="hero-title" className="bg-loud text-white">
      <div className={`${wrap} pb-10 pt-7 md:pb-12 md:pt-9`}>
        <h1 id="hero-title" className="loud-1">
          Applied everywhere. <b className="lg:block">No interview calls?</b>
        </h1>
        <div className="mt-4 grid items-center gap-x-12 gap-y-4 md:mt-5 lg:grid-cols-[minmax(0,1.4fr)_auto] lg:justify-between">
          <p className="max-w-[40rem] text-[17px] leading-snug md:text-lg">
            Hexa is your AI job agent. It finds jobs in India that fit you,
            writes a new CV for each one, and auto applies by email from your
            own Gmail.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/onboarding" className={sunButton}>
              Start free
            </Link>
            <p className="text-[15px] leading-snug">
              No card needed.
              <br />
              Auto Apply
              {first
                ? ` from ${rupees(first.pricePaise)}, paid once.`
                : " needs a pass, paid once."}
            </p>
          </div>
        </div>
        <div className="mt-6 md:mt-7">
          <ProductVideo />
          <details className="mt-3 text-sm">
            <summary className="w-fit cursor-pointer rounded outline-none focus-visible:ring-4 focus-visible:ring-sun">
              The real app, with example data. Interviews are not guaranteed.{" "}
              <span className="underline underline-offset-4">
                Read the words
              </span>
            </summary>
            <p className="mt-2 max-w-[75ch] text-[15px] leading-relaxed">
              {SPOKEN}
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
