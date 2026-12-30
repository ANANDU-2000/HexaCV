import { Link } from "wouter";
import { HOME_FAQ } from "@/lib/marketing";
import LandingFaq from "./LandingFaq";
import { block, h2, textLink } from "./styles";

export default function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="border-t border-border">
      <div className={`${block} grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_2fr]`}>
        <div>
          <h2 id="faq-title" className={h2}>Questions</h2>
          <Link href="/contact" className={`mt-2 ${textLink}`}>Ask us something else</Link>
        </div>
        <LandingFaq items={HOME_FAQ} />
      </div>
    </section>
  );
}
