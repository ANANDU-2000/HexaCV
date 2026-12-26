import LegalPageShell from "@/shared/layout/LegalPageShell";
import SupportEmail from "@/components/SupportEmail";

const SECTIONS = [
  {
    title: "1. What you buy",
    body: "A Pro pass is a single payment for a fixed number of days and credits. It does not renew by itself, so there is no subscription to cancel.",
  },
  {
    title: "2. When you get a refund",
    body: "Ask within 7 days of paying, before you use any credit from the pass, and we refund the full amount. A payment taken twice, or taken without the pass turning on, is refunded in full.",
  },
  {
    title: "3. When you don't",
    body: "There is no refund once you have used any credit from the pass, or after 7 days. Not getting an interview or a job is not a reason for a refund.",
  },
  {
    title: "4. What happens to your pass",
    body: "A refunded pass ends: its days and credits are removed. Your resumes, applications and saved jobs stay.",
  },
];

export default function Refund() {
  return (
    <LegalPageShell title="Refund Policy">
      <div className="mt-8 flex flex-col gap-8 text-foreground">
        {SECTIONS.map(section => (
          <section key={section.title}>
            <h2 className="font-display text-lg font-semibold">{section.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.body}</p>
          </section>
        ))}
        <section>
          <h2 className="font-display text-lg font-semibold">5. How to ask</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Write to <SupportEmail /> from the email on your account, with the payment ID shown
            under Plan and billing. Refunds go back to the way you paid, through Razorpay; your
            bank decides how long that takes.
          </p>
        </section>
      </div>
    </LegalPageShell>
  );
}
