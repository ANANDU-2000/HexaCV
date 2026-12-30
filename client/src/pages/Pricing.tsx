import { useEffect } from "react";
import { Link } from "wouter";
import LandingFaq from "@/components/landing/LandingFaq";
import PlanTable, { usePlanOffers } from "@/components/landing/PlanTable";
import { HOME_FAQ } from "@/lib/marketing";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";
import { rupees } from "@shared/plans";

const MONEY_QUESTIONS = ["Can I cancel a paid plan?", "How are AI credits used?", "Is HexaCV free to use?"];

/** The same limits as the plan columns, lined up for comparing. */
function Comparison() {
  const { free, offers } = usePlanOffers();
  if (!offers.length) return null;
  const sends = offers.some(offer => offer.hasSends);
  const rows: [string, ...string[]][] = [
    ["Price", "₹0", ...offers.map(o => rupees(o.pricePaise))],
    ["Lasts", "No time limit", ...offers.map(o => `${o.days} days`)],
    ["Credits", `${free.creditsPerMonth} a month`, ...offers.map(o => `${o.credits} in all`)],
  ];
  if (sends) {
    rows.push(
      ["Auto Apply emails", "None", ...offers.map(o => (o.hasSends ? `Up to ${o.sends}` : "None"))],
      ["Most in one day", "None", ...offers.map(o => (o.hasSends ? `${o.sendsPerDay}` : "None"))]
    );
  }
  return (
    <section aria-labelledby="compare-title" className="mt-16 md:mt-24">
      <h2 id="compare-title" className="text-2xl font-medium tracking-tight md:text-3xl">Compare the plans</h2>
      {/* A table from 640px. On a phone the columns above already read one after another. */}
      <table className="mt-6 hidden w-full border-collapse text-left text-sm sm:table">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="py-3 pr-4 font-normal text-muted-foreground">Plan</th>
            {["Free", ...offers.map(o => o.name)].map(name => (
              <th key={name} scope="col" className="py-3 pr-4 font-semibold">{name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, ...values]) => (
            <tr key={label} className="border-b border-border">
              <th scope="row" className="py-3 pr-4 font-normal text-muted-foreground">{label}</th>
              {values.map((value, i) => <td key={i} className="py-3 pr-4 tabular-nums">{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-4 divide-y divide-border border-y border-border text-sm sm:hidden">
        {rows.slice(2).map(([label, ...values]) => (
          <div key={label} className="py-3">
            <dt className="font-semibold">{label}</dt>
            {["Free", ...offers.map(o => o.name)].map((name, i) => (
              <dd key={name} className="mt-1 flex justify-between gap-4 text-muted-foreground">
                <span>{name}</span>
                <span className="tabular-nums text-foreground">{values[i]}</span>
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Pricing() {
  const { offers } = usePlanOffers();
  const sends = offers.some(offer => offer.hasSends);
  useEffect(() => {
    document.title = "Pricing | HexaCV";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />
      <main id="main" className="mx-auto w-full max-w-[1264px] flex-1 px-4 pb-20 pt-12 sm:px-8 md:pt-20">
        <h1 className="type-section max-w-[22ch]">Free to start. Pay once when you want HexaCV to apply for you.</h1>
        <p className="type-lead mt-5 max-w-[42rem]">
          A pass is paid once and never renews by itself.
          {sends
            ? " Auto Apply sends from your own Gmail, and a send is used only when Gmail accepts the email: tests, failures and duplicates use none."
            : " One credit tailors one application, builds one CV or runs one AI check."}
        </p>
        <h2 className="sr-only">Plans</h2>
        <div className="mt-10 md:mt-14"><PlanTable /></div>
        <Comparison />
        <section aria-labelledby="money-title" className="mt-16 grid gap-x-16 gap-y-6 md:mt-24 lg:grid-cols-[1fr_2fr]">
          <h2 id="money-title" className="text-2xl font-medium tracking-tight md:text-3xl">Paying and refunds</h2>
          <div>
            <LandingFaq items={HOME_FAQ.filter(item => MONEY_QUESTIONS.includes(item.q))} />
            <p className="mt-6 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
              {sends &&
                "Send numbers are upper limits, not a promise: HexaCV emails only jobs you're eligible for that ask for applications by email. Sends you don't use, because no suitable jobs turned up, carry over to your next pass. "}
              A pass does not guarantee interviews or a job. By buying you agree to our{" "}
              <Link href="/terms" className="text-primary underline">Terms</Link>,{" "}
              <Link href="/privacy" className="text-primary underline">Privacy Policy</Link> and{" "}
              <Link href="/refund" className="text-primary underline">Refund Policy</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
