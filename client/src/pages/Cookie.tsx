import LegalPageShell from "@/shared/layout/LegalPageShell";
import { analyticsAvailable, openConsentBanner } from "@/lib/analytics";
import { Button } from "@/shared/ui/button";

const h2 = "font-display text-lg font-semibold text-foreground";
const p = "mt-2 text-sm leading-relaxed";

export default function CookiePolicy() {
  return (
    <LegalPageShell title="Cookie Policy" contents>
      <div className="mt-8 flex flex-col gap-8 text-foreground">
        <section>
          <h2 className={h2}>1. Needed for the site to work</h2>
          <p className={p}>
            Firebase Authentication keeps you signed in using your browser's storage. Guest CV drafts and your choice
            about analytics are also kept in your browser. Razorpay sets its own cookies when you open the payment
            window.
          </p>
        </section>
        <section>
          <h2 className={h2}>2. Analytics, only if you accept</h2>
          <p className={p}>
            With your permission we use Google Analytics 4 to count visits and see which steps people finish, such as
            signing up or saving a job. It sets cookies named _ga and _ga_ followed by an id, which last up to two
            years. We do not send it your name, email, CV text or what you search for, and we switch off advertising
            features. Nothing from Google Analytics loads until you accept.
          </p>
        </section>
        <section>
          <h2 className={h2}>3. Changing your mind</h2>
          <p className={p}>
            Declining or withdrawing removes the analytics cookies and stops counting. You can also delete cookies in
            your browser settings.
          </p>
          {analyticsAvailable && (
            <Button variant="outline" className="mt-3 h-11" onClick={openConsentBanner}>
              Change my choice
            </Button>
          )}
        </section>
      </div>
    </LegalPageShell>
  );
}
