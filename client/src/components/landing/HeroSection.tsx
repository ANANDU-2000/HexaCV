import { rupees } from "@shared/plans";
import { usePlanOffers } from "./PlanTable";
import ProductVideo, { SPOKEN } from "./ProductVideo";
import SunLink from "./SunLink";
import { wrap } from "./styles";

/** The whole first screen: words, video and the four steps fit without scrolling. */
export default function HeroSection() {
  const { free, offers } = usePlanOffers();
  const first = offers.find(offer => offer.hasSends);
  return (
    <section aria-labelledby="hero-title" className="bg-loud text-white">
      <div className={`${wrap} flex flex-col justify-center pb-6 pt-4 md:pt-8 lg:min-h-[min(calc(100svh-4.5rem),50rem)] lg:py-5`}>
        <ProductVideo>
          <div className="@container">
            <h1 id="hero-title" className="loud text-[clamp(2rem,9.9cqi,3.75rem)] font-light leading-[1.02]">
              Applied everywhere. <b className="block font-extrabold">No interview calls?</b>
            </h1>
            <p className="mt-3 max-w-[34rem] text-[17px] leading-snug lg:mt-5 lg:text-[19px] lg:leading-[1.5]">
              <strong className="font-bold">Hexa is your AI job agent.</strong> It
              finds jobs in India that fit you, matches your CV to each one, and{" "}
              <strong className="font-bold">applies by email</strong> from your
              own Gmail. You say yes once.
            </p>
            <div className="mt-4 flex items-center gap-x-4 sm:gap-x-5 lg:mt-7">
              <SunLink href="/onboarding">Start free</SunLink>
              <p className="min-w-0 text-sm leading-snug sm:text-[15px]">
                No card needed.
                <br />
                {free.sends ? `First ${free.sends} applications free` : "Auto Apply"}
                {first ? `${free.sends ? ", then" : ""} from ${rupees(first.pricePaise)}, paid once.` : "."}
              </p>
            </div>
          </div>
        </ProductVideo>
        <details className="mt-3 text-sm lg:mt-4">
          <summary className="w-fit cursor-pointer rounded outline-none focus-visible:ring-4 focus-visible:ring-sun">
            The real app, with example data. Interviews are not guaranteed.{" "}
            <span className="underline underline-offset-4">Read what the video says</span>
          </summary>
          <p className="mt-2 max-w-[75ch] text-[15px] leading-relaxed">{SPOKEN}</p>
        </details>
      </div>
    </section>
  );
}
