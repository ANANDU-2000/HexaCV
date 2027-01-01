import { useEffect } from "react";
import { Link } from "wouter";
import LandingFaq from "@/components/landing/LandingFaq";
import PlanTable, { usePlanOffers } from "@/components/landing/PlanTable";
import { wrap } from "@/components/landing/styles";
import { PRICING_FAQ } from "@/lib/marketing";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";

export default function Pricing() {
  const { offers } = usePlanOffers();
  useEffect(() => {
    document.title = "Pricing | HexaCV";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />

      <main id="main" className="flex-1">
        <div className="bg-gradient-to-b from-highlight-wash to-background">
          <div className={`${wrap} pb-12 pt-12 md:pt-20`}>
            <h1 className="type-section max-w-[22ch]">Free to start. Pay once when you want more.</h1>
            <p className="type-lead mt-4 max-w-[62ch]">
              A pass is paid once and never renews by itself.
              {offers.some(offer => offer.hasSends)
                ? " Auto Apply sends from your own Gmail, and a send is used only when Gmail accepts the email: tests, failures and duplicates use none. Sends you don't use, because no suitable jobs turned up, carry over to your next pass."
                : " One credit tailors one application, builds one resume or runs one AI check."}
            </p>
            <div className="mt-10"><PlanTable heading="h2" /></div>
          </div>
        </div>
        <div className={`${wrap} grid gap-x-16 gap-y-8 border-t border-border py-14 md:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]`}>
          <h2 className="type-section">Before you buy</h2>
          <LandingFaq items={PRICING_FAQ} />
        </div>
        <p className={`${wrap} pb-16 text-sm text-muted-foreground`}>
          {offers.some(offer => offer.hasSends)
            ? "These numbers are upper limits, not a promise: Hexa applies only to jobs that fit you. A new Gmail sender starts at 5 emails a day, then 10, then 20, so Google doesn't treat you as spam. "
            : ""}
          A pass does not guarantee interviews or a job. By buying you agree to our{" "}
          <Link href="/terms" className="text-primary underline">Terms</Link>,{" "}
          <Link href="/privacy" className="text-primary underline">Privacy Policy</Link> and{" "}
          <Link href="/refund" className="text-primary underline">Refund Policy</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
