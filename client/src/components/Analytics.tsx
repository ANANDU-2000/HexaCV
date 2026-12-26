/** Page views and the cookie question. Renders nothing without a GA id. */
import { useEffect, useSyncExternalStore } from "react";
import { Link, useLocation } from "wouter";
import { bannerNeeded, pageView, setConsent, subscribeConsent } from "@/lib/analytics";
import { Button } from "@/shared/ui/button";

export default function Analytics() {
  const [path] = useLocation();
  const ask = useSyncExternalStore(subscribeConsent, bannerNeeded, () => false);
  useEffect(() => {
    pageView();
  }, [path]);

  if (!ask) return null;
  return (
    <section
      aria-label="Cookie choices"
      // Sits above the phone tab bar.
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-2xl border border-border bg-card p-4 text-foreground shadow-lg md:bottom-4"
    >
      <p className="text-sm">
        May we count visits with Google Analytics? It sets cookies and shows us which pages and steps work. Your CV and
        personal details are not sent.{" "}
        <Link href="/cookies" className="text-primary underline">
          Cookie policy
        </Link>
      </p>
      {/* Both answers look the same: neither is pushed. */}
      <div className="mt-3 flex gap-2">
        <Button variant="outline" className="h-11 flex-1" onClick={() => setConsent("denied")}>
          Decline
        </Button>
        <Button variant="outline" className="h-11 flex-1" onClick={() => setConsent("granted")}>
          Accept
        </Button>
      </div>
    </section>
  );
}
