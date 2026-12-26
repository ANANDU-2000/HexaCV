import { HOME_FAQ } from "@/lib/marketing";
import LandingFaq from "./LandingFaq";
import { block, h2, textLink } from "./styles";

export default function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={`${block} grid gap-8 border-t border-border lg:grid-cols-[1fr_2fr]`}>
      <div>
        <h2 id="faq-title" className={h2}>Honest answers</h2>
        <p className="mt-3 text-muted-foreground">
          Something else? <a href="/contact" className={textLink}>Ask us</a>
        </p>
      </div>
      <LandingFaq items={HOME_FAQ} />
    </section>
  );
}
