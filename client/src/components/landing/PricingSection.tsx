import { Link } from "wouter";
import PlanTable from "./PlanTable";
import { block, h2, lead, textLink } from "./styles";

export default function PricingSection() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="border-t border-border">
      <div className={block}>
        <h2 id="pricing-title" className={h2}>Free to start. One pass when you're applying hard.</h2>
        <p className={lead}>
          One credit tailors one application, builds one CV, writes one learning plan, gives one set of five interview
          questions with feedback, or covers 10 assistant messages. A failed AI task returns it.
        </p>
        <div className="mt-10"><PlanTable /></div>
        <Link href="/pricing" className={`mt-2 ${textLink}`}>Full pricing and refunds</Link>
      </div>
    </section>
  );
}
