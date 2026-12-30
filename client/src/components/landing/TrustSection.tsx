/** Attio-style two-ink promise + crisp hairline guarantee columns. */
import { Ban, CreditCard, MailCheck, ShieldCheck } from "lucide-react";
import { block } from "./styles";

const GUARANTEES = [
  { icon: ShieldCheck, title: "No fake skills", text: "Unsupported claims and invented numbers are stripped before you see them." },
  { icon: Ban, title: "No portal password harvesting", text: "Zero LinkedIn or Naukri clicking bots putting your account at risk." },
  { icon: MailCheck, title: "Pay only when accepted", text: "Auto Apply sends count only after Gmail accepts the outgoing email." },
  { icon: CreditCard, title: "No surprise renewals", text: "One-time UPI passes. Unused sends carry over to your next pass." },
];

export default function TrustSection() {
  return (
    <section id="features" aria-labelledby="trust-title" className="border-t border-border bg-muted/50">
      <div className={block}>
        <div className="max-w-[66ch]">
          <h2 id="trust-title" className="font-display text-[1.75rem] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[2.25rem]">
            Not more applications. Better opportunities.{" "}
            <span className="font-normal text-muted-foreground">
              Every role is checked against your actual experience — you see what matches, why it matches and what
              happens next.
            </span>
          </h2>
        </div>

        <ul className="mt-10 grid list-none gap-6 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {GUARANTEES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="border-t border-border pt-4">
              <Icon className="h-4 w-4 text-primary" aria-hidden strokeWidth={1.85} />
              <h3 className="mt-3 text-[15px] font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
