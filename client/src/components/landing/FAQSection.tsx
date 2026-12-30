import { HOME_FAQ } from "@/lib/marketing";
import LandingFaq from "./LandingFaq";
import { block, h2, textLink } from "./styles";

export default function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="border-t border-border bg-background">
      <div className={`${block} max-w-[760px]`}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="faq-title" className={h2}>Honest answers</h2>
          <a href="/contact" className={textLink}>Ask us something else →</a>
        </div>
        <div className="mt-8">
          <LandingFaq items={HOME_FAQ} />
        </div>
      </div>
    </section>
  );
}
