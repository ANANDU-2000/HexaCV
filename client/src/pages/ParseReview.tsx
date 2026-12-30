import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/shared/ui/button";
import { loadEntryDraft, type EntryDraft } from "@/lib/entryDraft";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";

/**
 * Pre-targeting parsed-data review — PLAN.md §3 / DESIGN_DESKTOP.
 * Shows name + sections found so the user can catch parser mistakes.
 */
export default function ParseReview() {
  const [, setLocation] = useLocation();
  const [draft, setDraft] = useState<EntryDraft | null>(null);

  useEffect(() => {
    const d = loadEntryDraft();
    if (!d) {
      setLocation("/");
      return;
    }
    // Scratch/paste with no parse still goes through so user confirms intent
    setDraft(d);
  }, [setLocation]);

  if (!draft) {
    return (
      <div className="flex min-h-screen flex-col bg-background font-sans">
        <SiteHeader />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">Loading your draft…</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const continueToTarget = () => {
    // Guests proceed too — sign-in is gated at the build step, not the review.
    setLocation("/builder/target");
  };

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 py-12 md:py-20">
        <h1 className="type-page">Does this look right?</h1>
        <p className="mt-2 text-muted-foreground">
          This is what we read from your CV. You can fix anything later.
        </p>

        <dl className="mt-8 divide-y divide-border border-y border-border">
          {[
            ["Name", draft.name || "Not found. Add it in the editor."],
            ["From", draft.filename || (draft.source === "paste" ? "Pasted text" : draft.source)],
            ["Sections found", draft.sectionsFound?.length ? draft.sectionsFound.join(", ") : "None yet. They are sorted out in the next step."],
          ].map(([label, value]) => (
            <div key={label} className="gap-4 py-4 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)]">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="break-words font-medium">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse">
          <Button size="lg" className="sm:flex-1" onClick={continueToTarget}>Continue</Button>
          <Button asChild size="lg" variant="outline" className="sm:flex-1"><Link href="/">Go back</Link></Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
