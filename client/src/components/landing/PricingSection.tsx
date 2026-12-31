import { Link } from "wouter";
import PlanTable from "./PlanTable";
import { block, h2, lead, textLink } from "./styles";

export default function PricingSection() {
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-16 bg-background">
      <div className={block}>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
          <div>
            <h2 id="pricing-title" className={h2}>Free to start. Pay once if you need more.</h2>
            <p className={lead}>Passes are bought once and never renew by themselves.</p>
          </div>
          <Link href="/pricing" className={textLink}>See what each plan includes</Link>
        </div>
        <div className="mt-10"><PlanTable /></div>
      </div>
    </section>
  );
}
