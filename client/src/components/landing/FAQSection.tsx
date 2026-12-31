import { Link } from "wouter";
import { HOME_FAQ } from "@/lib/marketing";
import LandingFaq from "./LandingFaq";
import { block, textLink } from "./styles";

export default function FAQSection() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-16 border-t border-border bg-background">
      <div className={`${block} grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]`}>
        <div>
          <h2 id="faq-title" className="loud-2">Questions, <b>answered.</b></h2>
          <Link href="/contact" className={`mt-3 ${textLink}`}>Ask us something else</Link>
        </div>
        <LandingFaq items={HOME_FAQ} />
      </div>
    </section>
  );
}
